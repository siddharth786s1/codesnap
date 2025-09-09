// User model represents a user in the system
class User {
  constructor(data) {
    this.id = data.id;
    this.username = data.username;
    this.email = data.email;
    this.created_at = data.created_at;
  }

  // Remove sensitive information before sending to client
  sanitize() {
    const sanitized = { ...this };
    delete sanitized.password_hash;
    return sanitized;
  }
}

module.exports = { User };
