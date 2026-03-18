#!/bin/bash
# ==============================================================
# PDFcraft — One-Click AWS EC2 Deployment Script
# ==============================================================
# Run this on a fresh Ubuntu 22.04/24.04 EC2 instance:
#   chmod +x deploy.sh && ./deploy.sh
# ==============================================================

set -e

APP_DIR="/home/ubuntu/pdfcraft"
DOMAIN="${1:-_}"   # Pass your domain as first arg, or _ for IP-only

echo "==========================================="
echo "  PDFcraft Deployment — Starting Setup"
echo "==========================================="

# ------ 1. System packages ------
echo "[1/7] Installing system packages..."
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs nginx git

# ------ 2. Install PM2 ------
echo "[2/7] Installing PM2..."
sudo npm install -g pm2

# ------ 3. Clone or update repo ------
echo "[3/7] Setting up application code..."
if [ -d "$APP_DIR" ]; then
  echo "  App directory exists, pulling latest..."
  cd "$APP_DIR" && git pull
else
  echo "  Cloning repository..."
  echo "  ⚠️  Replace the URL below with your actual GitHub repo URL!"
  git clone https://github.com/YOUR_USERNAME/pdfcraft.git "$APP_DIR"
  cd "$APP_DIR"
fi

# ------ 4. Backend setup ------
echo "[4/7] Setting up backend..."
cd "$APP_DIR/backend"
npm install --production

# Create .env if it doesn't exist
if [ ! -f .env ]; then
  JWT_SECRET=$(openssl rand -hex 32)
  cat > .env << EOF
PORT=5000
JWT_SECRET=$JWT_SECRET
STRIPE_SECRET_KEY=sk_live_your_stripe_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=52428800
FRONTEND_URL=https://$DOMAIN
EOF
  echo "  ✅ Created .env with a random JWT secret"
  echo "  ⚠️  Edit backend/.env to add your real Stripe keys!"
fi

mkdir -p uploads
pm2 delete pdfcraft-backend 2>/dev/null || true
pm2 start server.js --name "pdfcraft-backend"

# ------ 5. Frontend setup ------
echo "[5/7] Building frontend..."
cd "$APP_DIR/frontend"
npm install
npm run build
pm2 delete pdfcraft-frontend 2>/dev/null || true
pm2 start npm --name "pdfcraft-frontend" -- run start

# ------ 6. PM2 auto-start on reboot ------
echo "[6/7] Configuring PM2 startup..."
pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu

# ------ 7. Nginx reverse proxy ------
echo "[7/7] Configuring Nginx..."
sudo tee /etc/nginx/sites-available/pdfcraft > /dev/null << 'NGINX'
server {
    listen 80;
    server_name DOMAIN_PLACEHOLDER;

    client_max_body_size 50M;

    location /api/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /uploads/ {
        proxy_pass http://localhost:5000;
        proxy_set_header Host $host;
    }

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
NGINX

sudo sed -i "s/DOMAIN_PLACEHOLDER/$DOMAIN/g" /etc/nginx/sites-available/pdfcraft
sudo ln -sf /etc/nginx/sites-available/pdfcraft /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl restart nginx

echo ""
echo "==========================================="
echo "  ✅ PDFcraft is LIVE!"
echo "==========================================="
echo ""
echo "  🌐 http://$DOMAIN"
echo ""
echo "  Next steps:"
echo "  1. Edit backend/.env with your real Stripe keys"
echo "  2. For HTTPS, run:"
echo "     sudo apt install certbot python3-certbot-nginx -y"
echo "     sudo certbot --nginx -d $DOMAIN"
echo ""
