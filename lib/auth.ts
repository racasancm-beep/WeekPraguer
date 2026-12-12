import { NextAuthOptions } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import AppleProvider from "next-auth/providers/apple";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { hashToken, parseMagicLoginIdentifier } from "@/lib/auth-server-utils";

const baseAdapter = PrismaAdapter(prisma);
const customAdapter = {
    ...baseAdapter,
    async createUser(data: any) {
        return prisma.user.create({
            data: {
                ...data,
                role: "RENTER",
            },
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

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    providers.push(
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        })
    );
}

if (process.env.APPLE_ID && process.env.APPLE_SECRET) {
    providers.push(
        AppleProvider({
            clientId: process.env.APPLE_ID,
            clientSecret: process.env.APPLE_SECRET,
        })
    );
}

export const authOptions: NextAuthOptions = {
    adapter: customAdapter as any,
    providers,

    session: {
        strategy: "jwt"
    },

    pages: {
        signIn: "/login",
        signOut: "/",
        error: "/login",
    },

    callbacks: {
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
