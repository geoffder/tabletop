<script lang="ts">
    import { m } from '$lib/paraglide/messages'
    import LegalLinks from './LegalLinks.svelte'
</script>

<footer class="site-footer">
    <span>{m.content_footer_free_to_play()}</span>
    <LegalLinks />
</footer>

<style>
    .site-footer {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 16px;
        margin-top: 48px;
        padding-top: 16px;
        border-top: 1px solid var(--color-gray-700);
        color: var(--color-gray-500);
        font-size: 13px;
    }
</style>
