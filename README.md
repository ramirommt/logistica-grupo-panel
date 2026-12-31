# Panel de Logística — Cloudflare Workers + D1 + WhatsApp Cloud API

## Despliegue rápido en Cloudflare (plan gratuito)

1. Instala dependencias e inicia sesión en Cloudflare:
   ```bash
   npm install
   npx wrangler login
   ```
2. Crea la base de datos D1 y copia el `database_id` que imprime en `wrangler.toml`:
   ```bash
   npx wrangler d1 create logistica-db
   npx wrangler d1 execute logistica-db --remote --file=schema.sql
   ```
3. Despliega el panel:
   ```bash
   npx wrangler deploy
   ```
4. Cuando Marketing/Gerencia te dé el acceso de Meta Cloud API, carga tus 2 claves secretas (sin subirlas al código):
   ```bash
   npx wrangler secret put WHATSAPP_TOKEN
   npx wrangler secret put WHATSAPP_PHONE_ID
   ```
