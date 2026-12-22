# Profile Settings Stack Panel Design

## Intent

From the sidebar profile menu, open complete settings in a modal without changing the active URL. Keep direct settings pages and header profile-menu behavior unchanged.

## Goals and constraints

- Use the official KokonutUI Stack Panel component installed from its registry, not a local imitation.
- Show Profile and Security only when applicable; show Admin only when the authenticated user has `academic_years.manage`.
- Reuse existing settings forms, controllers, validation, and save endpoints.
- Security actions retain password-confirmation and permission behavior.
- Keep the active URL unchanged when opening and saving from the modal.

## Non-goals

- No new settings or permission grants.
- No redesign of the standalone `/settings/*` pages.

## Approaches

1. **Recommended: hydrate modal data in shared Inertia props.** Add permission-gated settings payload for admin and security alongside the current page response. This keeps the modal self-contained and preserves URL, with the tradeoff that a small amount of settings data is shared on authenticated requests.
2. Fetch settings pages when opening the modal. This avoids shared payload but introduces extra navigation/request complexity and needs a separate data endpoint or careful Inertia partial reload behavior.
3. Navigate to standalone settings pages inside the dialog. This reuses page routing but complicates preserving the active URL and dialog lifecycle.

## Design

Install Stack Panel using `npx shadcn@latest add @kokonutui/stack-panel`. Use it as the navigation surface inside the existing dialog, with Profile, Security, and permission-gated Admin pages. Render existing form/control components as panel page content. Extend shared Inertia data with only the props needed by authorized users; keep writes on existing routes. Ensure profile update redirects back, and security/admin saves preserve the current referring URL. Keep standalone pages unchanged.

## Builder decisions

- Use existing permission checks on the server as source of truth; client visibility is not authorization.
- Ensure `RequirePassword` behavior remains in force for security settings.
- Verify types, production build, and relevant Laravel feature tests.
