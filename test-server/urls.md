# PDF Test Server URLs

## Local Development

Base URL: `http://localhost:3001`

### Endpoints

| Server | Path | CORS | iframe |
|--------|------|------|--------|
| A (CORS Enabled) | `/pdf/cors-enabled/sample.pdf` | Yes | Allowed |
| B (No CORS) | `/pdf/no-cors/sample.pdf` | No | Allowed |
| C (iframe Blocked) | `/pdf/iframe-blocked/sample.pdf` | Yes | Blocked |

### Full URLs (Local)

```
http://localhost:3001/pdf/cors-enabled/sample.pdf
http://localhost:3001/pdf/no-cors/sample.pdf
http://localhost:3001/pdf/iframe-blocked/sample.pdf
```

## ngrok Tunnel (for mobile testing)

After running `ngrok http 3001`, update the URLs below:

```
NGROK_URL=https://xxxx.ngrok.io

Server A: ${NGROK_URL}/pdf/cors-enabled/sample.pdf
Server B: ${NGROK_URL}/pdf/no-cors/sample.pdf
Server C: ${NGROK_URL}/pdf/iframe-blocked/sample.pdf
```

## Health Check

```
http://localhost:3001/health
```

## Testing Commands

```bash
# Test CORS headers
curl -I -H "Origin: http://test.com" http://localhost:3001/pdf/cors-enabled/sample.pdf

# Test no CORS
curl -I http://localhost:3001/pdf/no-cors/sample.pdf

# Test X-Frame-Options
curl -I http://localhost:3001/pdf/iframe-blocked/sample.pdf
```
