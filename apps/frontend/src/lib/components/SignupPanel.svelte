<script module lang="ts">
    import { PUBLIC_OPEN_SIGN_UP } from '$env/static/public'
    const isSignUpOpen: boolean = PUBLIC_OPEN_SIGN_UP === 'true'
</script>

<script lang="ts">
    import AuthLink from '$lib/components/AuthLink.svelte'
    import RichMessage from '$lib/components/RichMessage.svelte'
    import SignupForm from '$lib/components/SignupForm.svelte'
    import { m } from '$lib/paraglide/messages'

    let { onsignin }: { onsignin?: () => void } = $props()
</script>

{#snippet signinLink(text: string)}<AuthLink href="/login" onactivate={onsignin}>{text}</AuthLink
    >{/snippet}

{#if isSignUpOpen}
    <SignupForm {onsignin} />
{:else}
    <div class="flex flex-col gap-4 text-gray-600 dark:text-gray-300">
        <p>{m.auth_invite_required()}</p>
        <p class="auth-secondary text-sm">
            <RichMessage parts={m.auth_have_account.parts()} markup={{ signin: signinLink }} />
        </p>
    </div>
{/if}
