import NextAuth, { type DefaultSession, type NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import 'next-auth/jwt';
import { connectToDatabase } from '@/lib/db/mongoose';
import { verifyPassword } from '@/lib/auth/crypto';
import { loginSchema } from '@/lib/validation/auth';
import { UserModel } from '@/models/User';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      sessionVersion: number;
    } & DefaultSession['user'];
  }

  interface User {
    id: string;
    sessionVersion: number;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    userId?: string;
    sessionVersion?: number;
  }
}

function readAuthEnv(key: string): string | undefined {
  const raw = process.env[key];
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  return cleaned || undefined;
}

function buildAuthConfig(): NextAuthConfig {
  const googleClientId = readAuthEnv('GOOGLE_CLIENT_ID');
  const googleClientSecret = readAuthEnv('GOOGLE_CLIENT_SECRET');
  const authSecret = readAuthEnv('AUTH_SECRET');
  const nodeEnv = readAuthEnv('NODE_ENV') ?? 'development';

  const providers: NextAuthConfig['providers'] = [
    Credentials({
      name: 'Email & Password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        await connectToDatabase();
        const user = await UserModel.findOne({ email: parsed.data.email })
          .select('+passwordHash')
          .lean();

        if (!user || user.status !== 'active' || !user.passwordHash) {
          return null;
        }

        const valid = await verifyPassword(parsed.data.password, user.passwordHash);
        if (!valid) {
          return null;
        }

        return {
          id: user._id.toString(),
          email: user.email,
          name: user.name,
          image: user.avatarUrl ?? null,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ];

  if (googleClientId && googleClientSecret) {
    providers.push(
      Google({
        clientId: googleClientId,
        clientSecret: googleClientSecret,
      }),
    );
  }

  return {
    trustHost: true,
    secret:
      authSecret ||
      (nodeEnv !== 'production' ? 'buildflow-dev-secret-change-in-production' : undefined),
    session: {
      strategy: 'jwt',
      maxAge: 7 * 24 * 60 * 60,
      updateAge: 24 * 60 * 60,
    },
    pages: {
      signIn: '/login',
      error: '/login',
    },
    providers,
    callbacks: {
      async signIn({ user, account }) {
        if (account?.provider === 'google' && user.email) {
          await connectToDatabase();
          const email = user.email.toLowerCase().trim();
          const existing = await UserModel.findOne({ email });

          if (existing) {
            if (existing.status !== 'active') {
              return false;
            }
            const alreadyLinked = existing.oauthAccounts.some(
              (acc) =>
                acc.provider === 'google' &&
                acc.providerAccountId === account.providerAccountId,
            );
            if (!alreadyLinked && account.providerAccountId) {
              existing.oauthAccounts.push({
                provider: 'google',
                providerAccountId: account.providerAccountId,
              });
            }
            if (!existing.emailVerifiedAt) {
              existing.emailVerifiedAt = new Date();
            }
            await existing.save();
            user.id = existing._id.toString();
            user.sessionVersion = existing.sessionVersion;
            return true;
          }

          const created = await UserModel.create({
            name: user.name?.trim() || email.split('@')[0] || 'User',
            email,
            avatarUrl: user.image ?? undefined,
            emailVerifiedAt: new Date(),
            status: 'active',
            oauthAccounts: account.providerAccountId
              ? [{ provider: 'google', providerAccountId: account.providerAccountId }]
              : [],
          });
          user.id = created._id.toString();
          user.sessionVersion = created.sessionVersion;
          return true;
        }

        return true;
      },
      async jwt({ token, user }) {
        if (user) {
          token.userId = user.id;
          token.sessionVersion = user.sessionVersion;
        }
        return token;
      },
      async session({ session, token }) {
        if (session.user && token.userId) {
          session.user.id = token.userId;
          session.user.sessionVersion = token.sessionVersion ?? 1;
        }
        return session;
      },
    },
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => buildAuthConfig());
