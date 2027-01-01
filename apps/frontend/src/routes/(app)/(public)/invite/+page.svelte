<script lang="ts">
    import { page } from '$app/state'
    import { Button, Card } from 'flowbite-svelte'
    import DiscordSignIn, {
        isEnabled as isDiscordLoginEnabled
    } from '$lib/components/DiscordSignIn.svelte'
    import GoogleSignIn, {
        isEnabled as isGoogleLoginEnabled
    } from '$lib/components/GoogleSignIn.svelte'
    import { m } from '$lib/paraglide/messages'
    import { getAppContext } from '$lib/stores/appContext.svelte'
    import { isSiteInviteNotOpen } from '$lib/utils/accountErrors'
    import { LatestRequest } from '$lib/utils/latestRequest'

    type InviteCheck = 'checking' | 'open' | 'closed' | 'failed'

    const { api, authorizationService } = getAppContext()
    const requests = new LatestRequest()
    const member = $derived(authorizationService.getSessionUser())
    const code = $derived(page.url.hash.slice(1))
    let check = $state<InviteCheck>('checking')

    const headings: Record<InviteCheck, () => string> = {
        checking: m.auth_invite_checking,
        open: m.auth_invite_heading,
        closed: m.auth_invite_closed_heading,
        failed: m.auth_invite_failed_heading
    }

    $effect(() => {
        if (!member) void accept(code)
    })

    async function accept(presentedCode: string) {
        const current = requests.begin()
        check = 'checking'
        const outcome = await acceptance(presentedCode)
        if (current()) check = outcome
    }

    async function acceptance(presentedCode: string): Promise<InviteCheck> {
        if (!presentedCode) return 'closed'
        try {
            await api.acceptSiteInvite(presentedCode)
            return 'open'
        } catch (error) {
            return isSiteInviteNotOpen(error) ? 'closed' : 'failed'
        }
    }
</script>

<svelte:head>
    <title>{m.auth_invite_page_title()}</title>
</svelte:head>

<main class="flex min-h-[calc(100dvh-70px)] flex-col items-center justify-center px-4 py-8">
    <Card class="w-full max-w-sm gap-4 p-4 sm:p-6">
        {#if member}
            <h1 class="text-2xl font-medium text-gray-900 dark:text-gray-300">
                {m.auth_invite_heading()}
            </h1>
            <p class="text-gray-600 dark:text-gray-300">{m.auth_invite_member()}</p>
            <Button color="blue" href="/">{m.auth_invite_continue()}</Button>
        {:else}
            <h1
                class="text-2xl font-medium text-gray-900 dark:text-gray-300"
                aria-live="polite"
                aria-busy={check === 'checking'}
            >
                {headings[check]()}
            </h1>
            {#if check === 'open'}
                <p class="text-gray-600 dark:text-gray-300">{m.auth_invite_detail()}</p>
                <div class="flex flex-col gap-3">
                    {#if isGoogleLoginEnabled}<GoogleSignIn mode="login" />{/if}
                    {#if isDiscordLoginEnabled}<DiscordSignIn mode="login" />{/if}
                </div>
            {:else if check === 'closed'}
                <p class="text-gray-600 dark:text-gray-300">{m.auth_invite_closed_detail()}</p>
            {:else if check === 'failed'}
                <p class="text-gray-600 dark:text-gray-300">{m.auth_join_load_failed_detail()}</p>
                <Button color="blue" onclick={() => accept(code)}>{m.auth_invite_retry()}</Button>
            {/if}
        {/if}
    </Card>
</main>
