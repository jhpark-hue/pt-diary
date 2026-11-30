const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");
const http = require("http");

const config = getDefaultConfig(__dirname);

config.watcher = {
  ...config.watcher,
  additionalExts: config.watcher?.additionalExts || [],
};

config.resolver = {
  ...config.resolver,
  blockList: [
    ...(Array.isArray(config.resolver?.blockList) ? config.resolver.blockList : config.resolver?.blockList ? [config.resolver.blockList] : []),
    new RegExp(path.resolve(__dirname, ".local/state").replace(/[/\\]/g, "[/\\\\]") + ".*"),
  ],
};

config.server = {
  ...config.server,
  enhanceMiddleware: (middleware) => {
    return (req, res, next) => {
      if (
        req.url === "/admin" ||
        req.url.startsWith("/admin?") ||
        req.url.startsWith("/admin/") ||
        req.url.startsWith("/api/admin")
      ) {
        const backendUrl = `http://localhost:5000${req.url}`;
        const proxyReq = http.request(
          backendUrl,
          {
            method: req.method,
            headers: { ...req.headers, host: "localhost:5000" },
          },
          (proxyRes) => {
            res.writeHead(proxyRes.statusCode, proxyRes.headers);
            proxyRes.pipe(res);
          }
        );
        proxyReq.on("error", () => {
          res.writeHead(502);
          res.end("Backend server not available");
        });
        req.pipe(proxyReq);
        return;
      }
      return middleware(req, res, next);
    };
  },
};

module.exports = config;
