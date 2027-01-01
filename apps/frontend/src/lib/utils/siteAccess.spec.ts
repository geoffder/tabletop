import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
    vi.doUnmock('$env/static/public')
    vi.resetModules()
})

async function siteAccess(PUBLIC_OPEN_SITE: string) {
    vi.resetModules()
    vi.doMock('$env/static/public', () => ({ PUBLIC_OPEN_SITE }))
    return import('./siteAccess')
}

describe('opensToVisitors', () => {
    it('shows visitors only what signing in needs', async () => {
        const { opensToVisitors } = await siteAccess('')
        for (const route of [
            '/(app)/(unauthed)/login',
            '/(app)/(unauthed)/login/username',
            '/(app)/(unauthed)/forgot/password',
            '/(app)/(public)/invite',
            '/(app)/(public)/email/passwordReset/[token]',
            '/(app)/(public)/terms'
        ]) {
            expect(opensToVisitors(route), route).toBe(true)
        }
        for (const route of [
            '/(app)/(unauthed)',
            '/(app)/(public)/about',
            '/(app)/(public)/join/[id]',
            '/(app)/(library)/library/[titleId]',
            '/(app)/(public)/invited',
            null
        ]) {
            expect(opensToVisitors(route), String(route)).toBe(false)
        }
    })

    it('shows everything on an open site', async () => {
        const { opensToVisitors } = await siteAccess('true')
        expect(opensToVisitors('/(app)/(unauthed)')).toBe(true)
    })
})
