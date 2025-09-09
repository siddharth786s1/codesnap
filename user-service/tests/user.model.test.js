const { User } = require('../models/user');

describe('User Model', () => {
  it('should create a user object with correct properties', () => {
    const userData = {
      id: 1,
      username: 'testuser',
      email: 'test@example.com',
      created_at: '2023-01-01T00:00:00Z'
    };

    const user = new User(userData);

    expect(user.id).toBe(1);
    expect(user.username).toBe('testuser');
    expect(user.email).toBe('test@example.com');
    expect(user.created_at).toBe('2023-01-01T00:00:00Z');
  });

  it('should sanitize user object by removing sensitive data', () => {
    const userData = {
      id: 1,
      username: 'testuser',
      email: 'test@example.com',
      created_at: '2023-01-01T00:00:00Z'
    };

    const user = new User(userData);
    // Add sensitive data that should be removed
    user.password_hash = 'hashedpassword';

    const sanitizedUser = user.sanitize();

    expect(sanitizedUser).toHaveProperty('id', 1);
    expect(sanitizedUser).toHaveProperty('username', 'testuser');
    expect(sanitizedUser).toHaveProperty('email', 'test@example.com');
    expect(sanitizedUser).toHaveProperty('created_at', '2023-01-01T00:00:00Z');
    expect(sanitizedUser).not.toHaveProperty('password_hash');
  });
});
