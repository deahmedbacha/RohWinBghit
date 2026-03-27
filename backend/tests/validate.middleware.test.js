jest.mock('../src/utils/response.util', () => {
    return {
        validationError: jest.fn()
    };
});

const validate = require('../src/middlewares/validate.middleware');
const { z } = require('zod');
const ResponseUtil = require('../src/utils/response.util');

describe('Validate Middleware', () => {
    let mockReq, mockRes, next;
    const schema = z.object({
        name: z.string().min(3),
        age: z.number().int().positive()
    });

    beforeEach(() => {
        mockReq = { body: {}, query: {} };
        mockRes = { 
            status: jest.fn().mockReturnThis(), 
            json: jest.fn().mockReturnThis() 
        };
        next = jest.fn();
        jest.clearAllMocks();
    });

    test('should call next if validation succeeds', () => {
        mockReq.body = { name: 'John', age: 25 };
        validate(schema)(mockReq, mockRes, next);
        expect(next).toHaveBeenCalled();
        expect(mockReq.body.name).toBe('John');
    });

    test('should return validation error if validation fails', () => {
        mockReq.body = { name: 'Jo', age: -1 };
        ResponseUtil.validationError.mockReturnValue(mockRes);
        
        validate(schema)(mockReq, mockRes, next);
        
        expect(ResponseUtil.validationError).toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });

    test('should validate from different source (query)', () => {
        mockReq.query = { name: 'John', age: 25 };
        validate(schema, 'query')(mockReq, mockRes, next);
        expect(next).toHaveBeenCalled();
    });
});
