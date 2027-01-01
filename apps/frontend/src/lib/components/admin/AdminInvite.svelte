<script lang="ts">
    import { copyTextToClipboard } from '@tabletop/frontend-components'
    import { toast } from 'svelte-sonner'
    import {
        siteInvitePath,
        SiteInviteStatus,
        siteInviteStatus,
        UserStatus,
        type SiteInviteMember,
        type SiteInviteOverview
    } from '@tabletop/common'
    import { getAppContext } from '$lib/stores/appContext.svelte'
    import { minuteClock } from '$lib/utils/clock.svelte'
    import { AdminSubmission } from './adminSubmission.svelte'

    let {
        overview,
        oncancelled
    }: { overview: SiteInviteOverview; oncancelled: () => Promise<void> } = $props()

    const { api } = getAppContext()
    const submission = new AdminSubmission('Could not cancel the invite')
    const invite = $derived(overview.invite)
    const status = $derived(siteInviteStatus(invite, minuteClock.now))
    const open = $derived(status === SiteInviteStatus.Open)

    const formatted = (date: Date) =>
        date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

    const statusText = $derived.by(() => {
        switch (status) {
            case SiteInviteStatus.Open:
                return `Works until ${formatted(invite.expiresAt)}`
            case SiteInviteStatus.Used:
                return 'Used up'
            case SiteInviteStatus.Expired:
                return `Expired ${formatted(invite.expiresAt)}`
            case SiteInviteStatus.Cancelled:
                return 'Cancelled'
        }
    })

    function memberName({ username, status }: SiteInviteMember): string {
        if (!status || status === UserStatus.Deleted) return 'a deleted account'
        return username ?? 'someone still signing up'
    }

    async function copyLink() {
        try {
            await copyTextToClipboard(
                new URL(siteInvitePath(invite.code), window.location.origin).href
            )
            toast.success('Invite link copied')
        } catch {
            toast.error('Could not copy the link')
        }
    }

    function cancel() {
        if (
            !confirm(
                'Cancel this invite? Its link stops working. People who joined keep their accounts.'
            )
        )
            return
        void submission.run(async () => {
            await api.cancelSiteInvite(invite.code)
            await oncancelled()
        })
    }
</script>

<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
    <div class="flex min-w-0 flex-col gap-0.5 text-sm">
        <span class="font-medium" class:text-gray-500={!open} class:dark:text-gray-400={!open}>
            {statusText}
        </span>
        <span class="text-xs text-gray-500 dark:text-gray-400">
            {invite.joinedUserIds.length} of {invite.maxUses} used · created {formatted(
                invite.createdAt
            )}
        </span>
        {#if overview.members.length}
            <span class="text-xs text-gray-600 dark:text-gray-300">
                Joined: {overview.members.map(memberName).join(', ')}
            </span>
        {/if}
    </div>
    {#if open}
        <div class="flex gap-2">
            <button
                type="button"
                onclick={copyLink}
                class="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-800"
                >Copy link</button
            >
            <button
                type="button"
                disabled={submission.saving}
                onclick={cancel}
                class="rounded-md border border-red-500 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-950/40"
                >Cancel</button
            >
        </div>
    {/if}
    {#if submission.error}<p role="alert" class="w-full text-sm text-red-600 dark:text-red-300">
            {submission.error}
        </p>{/if}
</div>
