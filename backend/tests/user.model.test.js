const UserModel = require('../src/models/User.model');
const knex = require('knex');
const dbConfig = require('../src/config/database');

describe('UserModel', () => {
    let db;
    let userModel;

    beforeAll(async () => {
        db = knex(dbConfig);
        await db.migrate.latest();
        userModel = new UserModel(db);
    });

    afterAll(async () => {
        await db.destroy();
    });

    beforeEach(async () => {
        await db('users').del();
    });

    test('should create and find a user by email', async () => {
        const userData = {
            email: 'TEST@email.com',
            password: 'password123',
            firstName: 'Test',
            lastName: 'User',
            phone: '+213700000001',
            role: 'passenger'
        };
        
        await userModel.create(userData);
        
        // case-insensitive check
        const user = await userModel.findByEmail('test@email.com');
        expect(user).toBeDefined();
        expect(user.email).toBe('test@email.com');
    });

    test('should find user by phone', async () => {
        const userData = {
            email: 'phone@test.com',
            password: 'password123',
            firstName: 'Phone',
            lastName: 'User',
            phone: '+213770123456'
        };
        await userModel.create(userData);
        
        const user = await userModel.findByPhone('+213770123456');
        expect(user).toBeDefined();
        expect(user.id).toBeDefined();
    });

    test('should verify email', async () => {
        const userData = {
            email: 'verify@test.com',
            password: 'password123',
            firstName: 'Verify',
            lastName: 'User',
            phone: '+213700000002'
        };
        const created = await userModel.create(userData);
        expect(created.isVerified).toBe(false);
        
        const verified = await userModel.verifyEmail(created.id);
        expect(verified.isVerified).toBe(true);
        expect(verified.emailVerifiedAt).toBeDefined();
    });

    test('should delete user (soft delete)', async () => {
        const userData = {
            email: 'delete@test.com',
            password: 'password123',
            firstName: 'Delete',
            lastName: 'User',
            phone: '+213700000003'
        };
        const created = await userModel.create(userData);
        
        await userModel.delete(created.id);
        
        const found = await userModel.findById(created.id);
        expect(found).toBeNull();
        
        // Check DB directly
        const dbUser = await db('users').where({ id: created.id }).first();
        expect(dbUser.is_active).toBe(false);
    });

    test('should get statistics', async () => {
        await userModel.create({ email: 'p1@t.com', password: 'p', firstName: 'p', lastName: 'p', phone: '700000011', role: 'passenger' });
        await userModel.create({ email: 'd1@t.com', password: 'p', firstName: 'd', lastName: 'd', phone: '700000012', role: 'driver' });
        
        const stats = await userModel.getStatistics();
        expect(parseInt(stats.total_users)).toBe(2);
        expect(parseInt(stats.passengers)).toBe(1);
        expect(parseInt(stats.drivers)).toBe(1);
    });

    test('should search users', async () => {
        await userModel.create({ email: 'search1@t.com', password: 'p', firstName: 'UniqueName', lastName: 'Alpha', phone: '700000013' });
        await userModel.create({ email: 'search2@t.com', password: 'p', firstName: 'Beta', lastName: 'Gamma', phone: '700000014' });
        
        const results = await userModel.search('Unique');
        expect(results.length).toBe(1);
        expect(results[0].firstName).toBe('UniqueName');
    });

    test('should find by role', async () => {
        await userModel.create({ email: 'r1@t.com', password: 'p', firstName: 'r1', lastName: 'r1', phone: '700000015', role: 'driver' });
        
        const drivers = await userModel.findByRole('driver');
        expect(drivers.length).toBe(1);
        expect(drivers[0].role).toBe('driver');
    });
});
