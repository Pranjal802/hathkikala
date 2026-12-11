import passport from 'passport';
import { Strategy as JwtStrategy, ExtractJwt, type StrategyOptionsWithoutRequest } from 'passport-jwt';
import type { Request } from 'express';
import dotenv from 'dotenv';
import User from '../models/User.js';

dotenv.config();

// Custom extractor: pull token from cookie or Authorization header
const cookieExtractor = (req: Request): string | null => {
    if (req && req.cookies) {
        return req.cookies.token || null;
    }
    return null;
};

export function getJwtSecret(): string {
    const envSecret = process.env.JWT_SECRET?.trim();
    if (envSecret) return envSecret;
    if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_SECRET environment variable must be set in production');
    }
    return 'dev-only-insecure-jwt-secret-change-me';
}

const options: StrategyOptionsWithoutRequest = {
    jwtFromRequest: ExtractJwt.fromExtractors([
        cookieExtractor,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
    ]),
    secretOrKey: getJwtSecret(),
};

passport.use(
    new JwtStrategy(options, async (payload, done) => {
        try {
            if (!payload?.exp || Date.now() >= payload.exp * 1000) {
                return done(null, false, { message: "Session expired" });
            }
            const user = await User.findById(payload.userId);
            if (!user || !user.isActive || user.isAnonymized) {
                return done(null, false);
            }
            return done(null, user); // attaches user to req.user
        } catch (err) {
            return done(err, false);
        }
    })
);

export default passport;