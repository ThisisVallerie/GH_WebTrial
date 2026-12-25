# vallerie-web

Portfolio site built with Next.js (App Router), Tailwind CSS v4 and shadcn/ui.

## Development

```bash
pnpm install
pnpm dev                        # http://127.0.0.1:5400
HOST=<tailscale-ip> pnpm dev    # reachable over Tailscale
```

`HOST` and `PORT` override the defaults.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm build
```

## Adding UI components

```bash
pnpm dlx shadcn@latest add <component>
```

Components are written to `src/components/ui`.
