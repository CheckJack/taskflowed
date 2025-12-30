# Production Deployment Guide

## Pre-Deployment Checklist

- [ ] All environment variables configured
- [ ] Strong JWT secrets generated (32+ characters)
- [ ] Database migrations run
- [ ] SSL/TLS certificates configured
- [ ] CORS origin set to production frontend URL
- [ ] Legacy API routes disabled (set `LEGACY_API_ENABLED=false`)
- [ ] Monitoring and logging configured
- [ ] Backup strategy implemented
- [ ] Load testing completed
- [ ] Security audit performed

## Environment Variables

Create a `.env` file with the following required variables:

```bash
# Server
NODE_ENV=production
PORT=3000

# Database
DATABASE_URL=postgresql://user:password@host:5432/taskflow
# OR use individual settings:
DB_HOST=your-db-host
DB_PORT=5432
DB_NAME=taskflow
DB_USER=your-db-user
DB_PASSWORD=your-strong-password

# JWT Secrets (Generate with: openssl rand -base64 32)
JWT_SECRET=your-32-character-secret-here
JWT_REFRESH_SECRET=your-32-character-refresh-secret-here
JWT_EXPIRES_IN=7d
JWT_REFRESH_EXPIRES_IN=30d

# CORS (Your production frontend URL)
CORS_ORIGIN=https://your-frontend-domain.com

# File Uploads
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=10485760
ALLOWED_FILE_TYPES=image/jpeg,image/png,application/pdf

# Optional: Disable legacy API routes
LEGACY_API_ENABLED=false
```

## Generate Secure Secrets

```bash
# Generate JWT_SECRET
openssl rand -base64 32

# Generate JWT_REFRESH_SECRET
openssl rand -base64 32
```

## Database Setup

1. **Create Database:**
```sql
CREATE DATABASE taskflow;
```

2. **Run Migrations:**
```bash
npm run migrate
npm run migrate:notes
npm run migrate:advanced-notes
npm run migrate:missing-tables
```

3. **Verify Tables:**
```sql
\dt
```

## Docker Deployment

### Build and Run

```bash
# Build production image
docker-compose -f docker-compose.prod.yml build

# Start services
docker-compose -f docker-compose.prod.yml up -d

# View logs
docker-compose -f docker-compose.prod.yml logs -f

# Stop services
docker-compose -f docker-compose.prod.yml down
```

### Manual Deployment

```bash
# Install dependencies
npm ci --only=production

# Build TypeScript
npm run build

# Run migrations
npm run migrate

# Start server
npm start
```

## Reverse Proxy (Nginx)

Example Nginx configuration:

```nginx
server {
    listen 80;
    server_name api.yourdomain.com;
    
    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.yourdomain.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    client_max_body_size 10M;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## SSL/TLS Certificates

### Using Let's Encrypt (Certbot)

```bash
# Install Certbot
sudo apt-get update
sudo apt-get install certbot python3-certbot-nginx

# Obtain certificate
sudo certbot --nginx -d api.yourdomain.com

# Auto-renewal (already configured)
sudo certbot renew --dry-run
```

## Monitoring

### Health Check Endpoint

```bash
curl https://api.yourdomain.com/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:00:00.000Z",
  "uptime": 3600,
  "database": {
    "status": "connected",
    "responseTime": 5
  },
  "disk": {
    "status": "accessible"
  }
}
```

### Logging

Logs are written to:
- Console (stdout/stderr)
- `logs/combined.log` - All logs
- `logs/error.log` - Error logs only

For production, consider:
- Centralized logging (ELK Stack, CloudWatch, etc.)
- Log rotation
- Log aggregation

## Database Backups

### Automated Backup Script

Create `scripts/backup-db.sh`:

```bash
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups"
DB_NAME="taskflow"
DB_USER="postgres"

pg_dump -U $DB_USER -d $DB_NAME > $BACKUP_DIR/backup_$DATE.sql

# Keep only last 30 days
find $BACKUP_DIR -name "backup_*.sql" -mtime +30 -delete
```

Add to crontab:
```bash
0 2 * * * /path/to/scripts/backup-db.sh
```

## Security Best Practices

1. **Never commit `.env` files**
2. **Use strong passwords and secrets**
3. **Enable HTTPS only**
4. **Configure proper CORS origins**
5. **Disable legacy API routes after migration**
6. **Regular security updates**
7. **Implement rate limiting** (already configured)
8. **Monitor logs for suspicious activity**
9. **Regular backups**
10. **Keep dependencies updated**

## Performance Optimization

1. **Database Indexing:** Ensure all frequently queried columns are indexed
2. **Connection Pooling:** Already configured (max: 20 connections)
3. **Caching:** Consider Redis for session storage and frequently accessed data
4. **CDN:** Use CDN for static file serving
5. **Load Balancing:** Use multiple instances behind a load balancer for high traffic

## Troubleshooting

### Server Won't Start

1. Check environment variables
2. Verify database connection
3. Check logs in `logs/error.log`
4. Verify port is not in use

### Database Connection Issues

1. Verify database is running
2. Check connection credentials
3. Verify network access/firewall rules
4. Check database logs

### File Upload Issues

1. Check disk space: `df -h`
2. Verify upload directory permissions
3. Check `MAX_FILE_SIZE` setting
4. Verify `ALLOWED_FILE_TYPES`

## Support

For issues or questions, check:
- Application logs: `logs/combined.log`
- Error logs: `logs/error.log`
- Health endpoint: `/health`

