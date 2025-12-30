# Backend Server Startup

## Important: Backend Must Be Running

The meetings feature requires the backend server to be running on port 3000.

## To Start the Backend

```bash
cd backend
npm run dev
```

The server will start on `http://localhost:3000`

## Verify Backend is Running

```bash
curl http://localhost:3000/health
```

Should return:
```json
{"status":"ok","timestamp":"..."}
```

## Auto-Start (Optional)

You can run the backend in the background, or use a process manager like `pm2`:

```bash
# Using pm2
npm install -g pm2
cd backend
pm2 start npm --name "taskflow-backend" -- run dev
pm2 save
pm2 startup  # To start on system boot
```

## Troubleshooting

**Port already in use:**
- Kill existing process: `kill $(lsof -ti:3000)`
- Or change PORT in `backend/.env`

**Database connection errors:**
- Check PostgreSQL is running
- Verify credentials in `backend/.env`
- Test: `psql -U postgres -d taskflow`

