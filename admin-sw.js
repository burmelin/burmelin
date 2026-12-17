// Service worker for the installable admin app (admin.html only).
//
// It caches NOTHING. Every request goes straight to the network, so product,
// order and stock data is always fresh and never stored on the phone, and the
// admin password (kept in the page's sessionStorage, or localStorage if
// "Keep me signed in" is ticked) never passes through it.
//
// Its only job: if the phone is offline when the app is opened, show a short
// "you're offline" message instead of the browser's error page.
//
// Registered from admin.html with scope '/admin', so it never runs on the shop
// pages (home, products, checkout, etc).

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const OFFLINE_PAGE = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>BURMELIN Admin</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
background:#F7F5F1;color:#111118;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;text-align:center;padding:24px">
<div><div style="font-weight:800;letter-spacing:.18em;margin-bottom:12px">BURMELIN ADMIN</div>
<p style="opacity:.7;margin:0 0 20px">No internet connection. Connect to Wi-Fi or mobile data, then try again.</p>
<button onclick="location.reload()" style="padding:12px 22px;background:#0054A5;color:#fff;border:0;border-radius:4px;font-size:14px">Try again</button></div>
</body></html>`;

self.addEventListener('fetch', (event) => {
  // Only page loads of the admin page itself. API calls, images and
  // everything else are left alone and go to the network as normal.
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request).catch(() =>
      new Response(OFFLINE_PAGE, {
        status: 503,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
      })
    )
  );
});
