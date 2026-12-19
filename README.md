# December Kuwait — store assistant backend

Zero-dependency Node service powering the chat assistant on the December Kuwait demo storefront.

- `GET /health` — service status
- `POST /api/chat` — `{ "messages": [{ "role": "user", "content": "..." }] }` → `{ "reply": "..." }`

Providers, in order: Google Gemini (when `GEMINI_API_KEY` is set), a public text model, then a built-in
Arabic knowledge base so the assistant always answers store questions (packages, prices, booking, delivery,
cancellation) even without a model key.

Deploy: Render Web Service, Node environment, start command `npm start`.
