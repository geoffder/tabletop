import { getAppContext } from '$lib/stores/appContext.svelte'
import type { PageLoad } from './$types'

export const load: PageLoad = async () => {
    await getAppContext().authorizationService.initialize()
}
