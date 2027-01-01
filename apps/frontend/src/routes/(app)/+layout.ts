import { getAppContext } from '$lib/stores/appContext.svelte'
import { opensToVisitors } from '$lib/utils/siteAccess'
import type { LayoutLoad } from './$types'

export const load: LayoutLoad = async ({ route, url }) => {
    if (!opensToVisitors(route.id)) {
        await getAppContext().authorizationService.requireSignedIn(url)
    }
}
