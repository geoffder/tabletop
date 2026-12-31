<script lang="ts">
    import { onMount } from 'svelte'
    import {
        DEFAULT_SITE_INVITE_DAYS,
        DEFAULT_SITE_INVITE_USES,
        type SiteInviteOverview
    } from '@tabletop/common'
    import { getAppContext } from '$lib/stores/appContext.svelte'
    import AdminInvite from './AdminInvite.svelte'
    import { AdminSubmission } from './adminSubmission.svelte'

    const { api } = getAppContext()
    const loading = new AdminSubmission('Could not load the invites')
    const submission = new AdminSubmission('Could not create the invite')
    const useChoices = [1, 5, 10, 25]
    const dayChoices = [1, 7, 30]

    let maxUses = $state(DEFAULT_SITE_INVITE_USES)
    let days = $state(DEFAULT_SITE_INVITE_DAYS)
    let overviews = $state<SiteInviteOverview[]>()

    async function reload() {
        overviews = await api.getSiteInvites()
    }

    function create(event: SubmitEvent) {
        event.preventDefault()
        void submission.run(async () => {
            await api.createSiteInvite({ maxUses, days })
            await reload()
        })
    }

    onMount(() => {
        void loading.run(reload)
    })
</script>

{#snippet choice(
    label: string,
    value: number,
    choices: number[],
    text: (n: number) => string,
    onchoose: (n: number) => void
)}
    <label class="flex flex-col gap-1 text-sm">
        <span class="text-gray-600 dark:text-gray-300">{label}</span>
        <select
            {value}
            onchange={(event) => onchoose(Number(event.currentTarget.value))}
            class="rounded-md border border-gray-300 bg-white py-1.5 pl-3 pr-8 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
        >
            {#each choices as candidate (candidate)}
                <option value={candidate}>{text(candidate)}</option>
            {/each}
        </select>
    </label>
{/snippet}

<form class="flex flex-wrap items-end gap-3" onsubmit={create}>
    {@render choice(
        'Can be used by',
        maxUses,
        useChoices,
        (n) => (n === 1 ? '1 person' : `${n} people`),
        (n) => (maxUses = n)
    )}
    {@render choice(
        'Expires after',
        days,
        dayChoices,
        (n) => (n === 1 ? '1 day' : `${n} days`),
        (n) => (days = n)
    )}
    <button
        type="submit"
        disabled={submission.saving}
        class="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
        >Create invite</button
    >
</form>
{#if submission.error}<p role="alert" class="mt-4 text-sm text-red-600 dark:text-red-300">
        {submission.error}
    </p>{/if}

<div class="mt-5" aria-busy={loading.saving}>
    {#if loading.error}
        <p role="alert" class="text-sm text-red-600 dark:text-red-300">{loading.error}</p>
    {:else if !overviews}
        <p class="text-sm text-gray-500 dark:text-gray-400">Loading…</p>
    {:else if !overviews.length}
        <p class="text-sm text-gray-500 dark:text-gray-400">No invites yet.</p>
    {:else}
        <ul
            class="divide-y divide-gray-200 rounded-xl border border-gray-200 dark:divide-gray-700/60 dark:border-gray-700/60"
        >
            {#each overviews as overview (overview.invite.code)}
                <li><AdminInvite {overview} oncancelled={reload} /></li>
            {/each}
        </ul>
    {/if}
</div>
