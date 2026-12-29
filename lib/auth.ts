import { NextAuthOptions } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import AppleProvider from "next-auth/providers/apple";
import FacebookProvider from "next-auth/providers/facebook";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashToken, parseMagicLoginIdentifier } from "@/lib/auth-server-utils";
import { extractReferralCode, REFERRAL_COOKIE_NAME } from "@/lib/referral-utils";
import {
    ALLOWED_OAUTH_ROLES,
    OAUTH_INTENT_COOKIE_NAME,
    generateAppleClientSecret,
    verifyOAuthIntentPayload,
} from "@/lib/oauth-helpers";

const baseAdapter = PrismaAdapter(prisma);
const customAdapter = {
    ...baseAdapter,
    async createUser(data: any) {
        let targetRole: UserRole = "RENTER";
        let rawReferralCode: string | undefined;

        try {
            const cookieStore = await cookies();
            const rawIntent = cookieStore.get(OAUTH_INTENT_COOKIE_NAME)?.value;
            const parsedIntent = verifyOAuthIntentPayload(rawIntent);
            if (parsedIntent && ALLOWED_OAUTH_ROLES.includes(parsedIntent.role)) {
                targetRole = parsedIntent.role as UserRole;
            }
            if (parsedIntent?.referralCode) {
                rawReferralCode = parsedIntent.referralCode;
            } else {
                const refCookie = cookieStore.get(REFERRAL_COOKIE_NAME)?.value;
                if (refCookie) {
                    rawReferralCode = extractReferralCode(decodeURIComponent(refCookie));
                }
            }
            try {
                cookieStore.delete(OAUTH_INTENT_COOKIE_NAME);
            } catch {
                // Ignore read-only cookie store in non-mutable contexts
            }
        } catch {
            // Fallback safely to RENTER when cookies() is unavailable
        }

        const normalizedEmail = String(data.email || "").trim().toLowerCase();
        const displayName =
            typeof data.name === "string" && data.name.trim()
                ? data.name.trim()
                : normalizedEmail.split("@")[0] || "User";

        let validReferralCodeRecord: any = null;
        if (rawReferralCode) {
            const cleanRef = extractReferralCode(rawReferralCode);
            if (cleanRef) {
                validReferralCodeRecord = await prisma.referralCode.findUnique({
                    where: { code: cleanRef },
                });
            }
        }

        return prisma.$transaction(async (tx) => {
            const newUser = await tx.user.create({
                data: {
                    ...data,
                    email: normalizedEmail,
                    name: displayName,
                    role: targetRole,
                    emailVerified: data.emailVerified ?? new Date(),
                },
            });

            if (validReferralCodeRecord && validReferralCodeRecord.referrerId !== newUser.id) {
                await tx.referral.create({
                    data: {
                        referrerId: validReferralCodeRecord.referrerId,
                        refereeId: newUser.id,
                        referralCodeId: validReferralCodeRecord.id,
                        status: "PENDING",
                    },
                });
            }

            return newUser;
        });
    },
};

const providers: any[] = [
    CredentialsProvider({
        name: "credentials",
        credentials: {
            email: { label: "Email", type: "email" },
            password: { label: "Password", type: "password" }
        },
        async authorize(credentials) {
            if (!credentials?.email || !credentials?.password) {
                throw new Error("Invalid credentials");
            }

            const normalizedEmail = credentials.email.trim().toLowerCase();

            const user = await prisma.user.findFirst({
                where: {
                    email: {
                        equals: normalizedEmail,
                        mode: "insensitive",
                    },
                },
            });

            if (!user || !user.password) {
                throw new Error("Invalid credentials");
            }

            const isPasswordValid = await bcrypt.compare(
                credentials.password,
                user.password
            );

            if (!isPasswordValid) {
                throw new Error("Invalid credentials");
            }

            if (!user.emailVerified && user.role !== "ADMIN") {
                throw new Error("EMAIL_NOT_VERIFIED");
            }

            return {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                image: user.image,
            };
        }
    }),
    CredentialsProvider({
        id: "magic-link",
        name: "Magic Link",
        credentials: {
            token: { label: "Token", type: "text" },
        },
        async authorize(credentials) {
            const rawToken = credentials?.token?.trim() || "";
            if (rawToken.length < 32 || rawToken.length > 256) {
                throw new Error("MAGIC_LINK_INVALID");
            }

            const hashed = hashToken(rawToken);
            const record = await prisma.verificationToken.findUnique({
                where: { token: hashed },
            });

            if (!record) {
                throw new Error("MAGIC_LINK_INVALID");
            }

            if (record.expires.getTime() < Date.now()) {
                await prisma.verificationToken.deleteMany({
                    where: { token: hashed },
                });
                throw new Error("MAGIC_LINK_INVALID");
            }

            const parsed = parseMagicLoginIdentifier(record.identifier);
            if (!parsed) {
                throw new Error("MAGIC_LINK_INVALID");
            }

            const user = await prisma.user.findUnique({
                where: { id: parsed.userId },
                select: {
                    id: true,
                    email: true,
                    name: true,
                    role: true,
                    image: true,
                    emailVerified: true,
                },
            });

            if (!user || user.role === "ADMIN") {
                await prisma.verificationToken.deleteMany({
                    where: { token: hashed },
                });
                throw new Error("MAGIC_LINK_FORBIDDEN");
            }

            await prisma.verificationToken.deleteMany({
                where: { token: hashed },
            });

            if (!user.emailVerified) {
                await prisma.user.update({
                    where: { id: user.id },
                    data: { emailVerified: new Date() },
                });
            }

            return {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                image: user.image,
            };
        },
    })
];

if (process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()) {
    providers.push(
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID.trim(),
            clientSecret: process.env.GOOGLE_CLIENT_SECRET.trim(),
            allowDangerousEmailAccountLinking: true,
            authorization: {
                params: {
                    prompt: "select_account",
                },
            },
        })
    );
}

const appleClientSecret = generateAppleClientSecret();
if (process.env.APPLE_ID?.trim() && appleClientSecret) {
    providers.push(
        AppleProvider({
            clientId: process.env.APPLE_ID.trim(),
            clientSecret: appleClientSecret,
            allowDangerousEmailAccountLinking: true,
        })
    );
}

if (process.env.FACEBOOK_CLIENT_ID?.trim() && process.env.FACEBOOK_CLIENT_SECRET?.trim()) {
    providers.push(
        FacebookProvider({
            clientId: process.env.FACEBOOK_CLIENT_ID.trim(),
            clientSecret: process.env.FACEBOOK_CLIENT_SECRET.trim(),
            allowDangerousEmailAccountLinking: false,
        })
    );
}

export const authOptions: NextAuthOptions = {
    adapter: customAdapter as any,
    providers,

    session: {
        strategy: "jwt"
    },

    ...(process.env.NODE_ENV === "production"
        ? {
              cookies: {
                  pkceCodeVerifier: {
                      name: "__Secure-next-auth.pkce.code_verifier",
                      options: {
                          httpOnly: true,
                          sameSite: "none" as const,
                          path: "/",
                          secure: true,
                      },
                  },
                  state: {
                      name: "__Secure-next-auth.state",
                      options: {
                          httpOnly: true,
                          sameSite: "none" as const,
                          path: "/",
                          secure: true,
                      },
                  },
              },
          }
        : {}),

    pages: {
        signIn: "/login",
        signOut: "/",
        error: "/login",
    },

    callbacks: {
        async signIn({ user, account, profile }) {
            if (
                account?.provider === "google" ||
                account?.provider === "apple" ||
                account?.provider === "facebook"
            ) {
                const email = user?.email?.trim().toLowerCase();
                if (!email) {
                    return false;
                }
                // H1-02 fix: Require strict positive email verification for Google and Apple OAuth
                const providerVerified =
                    (profile as any)?.email_verified === true ||
                    (profile as any)?.email_verified === "true";
                if (
                    (account.provider === "google" || account.provider === "apple") &&
                    !providerVerified
                ) {
                    return false;
                }

                const existingUser = await prisma.user.findFirst({
                    where: {
                        email: {
                            equals: email,
                            mode: "insensitive",
                        },
                    },
                    select: { id: true, role: true, emailVerified: true },
                });

                // Never allow ADMIN access or account linking via external OAuth
                if (existingUser?.role === "ADMIN") {
                    return false;
                }

                if (existingUser && !existingUser.emailVerified) {
                    await prisma.user.update({
                        where: { id: existingUser.id },
                        data: { emailVerified: new Date() },
                    });
                }
            }
            return true;
        },
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id;
                token.role = (user as any).role;
                token.name = user.name;
                token.email = user.email;
                (token as any).deleted = false;
            } else if (token.id) {
                try {
                    const dbUser = await prisma.user.findUnique({
                        where: { id: String(token.id) },
                        select: { id: true, name: true, role: true },
                    });
                    if (!dbUser) {
                        (token as any).deleted = true;
                        delete (token as any).id;
                        delete (token as any).role;
                        delete (token as any).email;
                    } else {
                        (token as any).deleted = false;
                        token.role = dbUser.role;
                        if (dbUser.name) token.name = dbUser.name;
                    }
                } catch {
                    // Ignore transient DB lookup errors
                }
            } else if ((!token.role || !token.name) && token.email) {
                try {
                    const dbUser = await prisma.user.findFirst({
                        where: {
                            email: {
                                equals: String(token.email).trim().toLowerCase(),
                                mode: "insensitive",
                            },
                        },
                        select: { id: true, name: true, role: true },
                    });
                    if (dbUser) {
                        (token as any).deleted = false;
                        token.id = dbUser.id;
                        token.role = dbUser.role;
                        if (dbUser.name) token.name = dbUser.name;
                    } else {
                        (token as any).deleted = true;
                    }
                } catch {
                    // Ignore transient DB lookup errors
                }
            }
            return token;
        },
        async session({ session, token }) {
            if ((token as any).deleted || !token.id) {
                return { expires: session.expires } as any;
            }
            if (session.user) {
                (session.user as any).id = token.id;
                (session.user as any).role = token.role || "RENTER";
                if (token.name) {
                    session.user.name = String(token.name);
                }
            }
            return session;
        }
    },

    secret: process.env.NEXTAUTH_SECRET,
    debug: process.env.NODE_ENV === "development",
};
