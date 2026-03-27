const emailService = require('../src/services/email.service');

describe('EmailService', () => {
    test('should throw error for unknown template', async () => {
        await expect(emailService.send('test@test.com', 'nonExistent'))
            .rejects.toThrow('Unknown template: nonExistent');
    });

    test('should fill template correctly', () => {
        const template = 'Hello {{name}}';
        const result = emailService.fillTemplate(template, { name: 'World' });
        expect(result).toBe('Hello World');
    });

    test('should handle missing data in fillTemplate', () => {
        const template = 'Hello {{name}}';
        const result = emailService.fillTemplate(template, {});
        expect(result).toBe('Hello {{name}}');
    });

    test('should send email in test mode', async () => {
        const result = await emailService.send('test@test.com', 'welcome', { firstName: 'John' });
        expect(result.status).toBe('sent');
        expect(result.to).toBe('test@test.com');
    });
});
