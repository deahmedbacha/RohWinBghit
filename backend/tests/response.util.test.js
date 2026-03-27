const ResponseUtil = require('../src/utils/response.util');

describe('ResponseUtil Utility', () => {
    let mockRes;

    beforeEach(() => {
        mockRes = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis(),
        };
    });

    test('success should return 200 with data by default', () => {
        const data = { id: 1 };
        ResponseUtil.success(mockRes, data);
        expect(mockRes.status).toHaveBeenCalledWith(200);
        expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({
            success: true,
            data,
        }));
    });

    test('error should return 500 with custom message', () => {
        const message = 'Server failure';
        ResponseUtil.error(mockRes, message);
        expect(mockRes.status).toHaveBeenCalledWith(500);
        expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({
            success: false,
            message,
        }));
    });

    test('created should return 201', () => {
        ResponseUtil.created(mockRes, { id: 2 });
        expect(mockRes.status).toHaveBeenCalledWith(201);
    });

    test('badRequest should return 400', () => {
        ResponseUtil.badRequest(mockRes, 'Validation failed', [{ field: 'email', error: 'invalid' }]);
        expect(mockRes.status).toHaveBeenCalledWith(400);
        expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({
            errors: expect.any(Array)
        }));
    });

    test('unauthorized should return 401', () => {
        ResponseUtil.unauthorized(mockRes);
        expect(mockRes.status).toHaveBeenCalledWith(401);
    });

    test('forbidden should return 403', () => {
        ResponseUtil.forbidden(mockRes);
        expect(mockRes.status).toHaveBeenCalledWith(403);
    });

    test('notFound should return 404', () => {
        ResponseUtil.notFound(mockRes);
        expect(mockRes.status).toHaveBeenCalledWith(404);
    });

    test('conflict should return 409', () => {
        ResponseUtil.conflict(mockRes);
        expect(mockRes.status).toHaveBeenCalledWith(409);
    });

    test('validationError should return 422', () => {
        ResponseUtil.validationError(mockRes, []);
        expect(mockRes.status).toHaveBeenCalledWith(422);
    });

    test('tooManyRequests should return 429', () => {
        ResponseUtil.tooManyRequests(mockRes);
        expect(mockRes.status).toHaveBeenCalledWith(429);
    });

    test('paginated should correctly calculate pagination fields', () => {
        const data = [1, 2, 3];
        const pagination = { page: 1, limit: 10, total: 25 };
        
        ResponseUtil.paginated(mockRes, data, pagination);
        
        expect(mockRes.status).toHaveBeenCalledWith(200);
        expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({
            pagination: expect.objectContaining({
                totalPages: 3,
                hasNext: true,
                hasPrev: false
            })
        }));
    });

    test('paginated should handle last page correctly', () => {
        const data = [21, 22];
        const pagination = { page: 3, limit: 10, total: 25 };
        
        ResponseUtil.paginated(mockRes, data, pagination);
        
        expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({
            pagination: expect.objectContaining({
                hasNext: false,
                hasPrev: true
            })
        }));
    });
});
