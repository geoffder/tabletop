import { PUBLIC_OPEN_SITE } from '$env/static/public'

export const isSiteOpen: boolean = PUBLIC_OPEN_SITE === 'true'

const VISITOR_ROUTES = [
    '/(app)/(unauthed)/login',
    '/(app)/(unauthed)/signup',
    '/(app)/(unauthed)/forgot',
    '/(app)/(public)/invite',
    '/(app)/(public)/email',
    '/(app)/(public)/privacy',
    '/(app)/(public)/terms'
]

export function opensToVisitors(routeId: string | null): boolean {
    return (
        isSiteOpen ||
        VISITOR_ROUTES.some((route) => routeId === route || routeId?.startsWith(`${route}/`))
    )
}
