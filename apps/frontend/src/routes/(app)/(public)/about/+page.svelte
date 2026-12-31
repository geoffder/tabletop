<script lang="ts">
    import { ArrowRightOutline } from 'flowbite-svelte-icons'
    import LibraryLink from '$lib/components/project/LibraryLink.svelte'
    import ProjectPrinciples from '$lib/components/project/ProjectPrinciples.svelte'
    import Wordmark from '$lib/components/project/Wordmark.svelte'
    import LegalLinks from '$lib/components/project/LegalLinks.svelte'
    import RichMessage from '$lib/components/RichMessage.svelte'
    import { m } from '$lib/paraglide/messages'

    const UPSTREAM = {
        name: 'Board Together',
        site: 'https://boardtogether.games',
        repository: 'https://github.com/justinkwaugh/tabletop'
    }
</script>

{#snippet wordmark()}<Wordmark />{/snippet}

<svelte:head>
    <title>{m.content_about_page_title()}</title>
    <meta name="description" content={m.content_about_page_description()} />
</svelte:head>

<main class="about-page collection-page">
    <header class="page-heading collection-header">
        <h1 class="collection-heading">{m.nav_about_us()}</h1>
        <LibraryLink label={m.dashboard_go_to_library()} />
    </header>

    <div class="introduction">
        <div class="intro-copy">
            <p class="lead">
                <RichMessage parts={m.content_about_lead.parts()} markup={{ wordmark }} />
            </p>
            <p class="welcome">
                {m.content_about_welcome()}
            </p>
        </div>
        <ProjectPrinciples />
    </div>

    <section class="credit" aria-labelledby="credit-heading">
        <h2 id="credit-heading">{m.content_about_credit_heading({ project: UPSTREAM.name })}</h2>
        <p>{m.content_about_credit_body({ project: UPSTREAM.name })}</p>
        <div class="credit-links">
            <a class="credit-link" href={UPSTREAM.site} target="_blank" rel="noreferrer">
                {m.content_about_credit_visit({ project: UPSTREAM.name })}
                <ArrowRightOutline class="h-4 w-4" />
                <span class="sr-only">{m.content_opens_in_new_tab()}</span>
            </a>
            <a class="credit-link" href={UPSTREAM.repository} target="_blank" rel="noreferrer">
                {m.content_about_explore_github()}
                <ArrowRightOutline class="h-4 w-4" />
                <span class="sr-only">{m.content_opens_in_new_tab()}</span>
            </a>
        </div>
    </section>
    <footer class="about-footer">
        <LegalLinks />
    </footer>
</main>

<style>
    .about-page {
        padding-bottom: 64px;
        color: var(--color-gray-200);
    }
    .about-footer {
        margin-top: 40px;
        padding-top: 16px;
        border-top: 1px solid var(--color-gray-700);
    }
    .page-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 12px 24px;
    }
    .introduction {
        display: grid;
        grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr);
        align-items: start;
        gap: 64px;
        padding: 8px 0 36px;
        border-bottom: 1px solid var(--color-gray-700);
    }
    .lead {
        max-width: 32ch;
        font-family: 'Source Sans 3', sans-serif;
        font-size: 28px;
        line-height: 1.35;
        letter-spacing: -0.015em;
    }
    .welcome {
        max-width: 56ch;
        margin-top: 16px;
        color: var(--color-gray-400);
        font-size: 15px;
        line-height: 1.7;
    }
    .credit {
        margin-top: 32px;
    }
    h2 {
        font-family: 'Source Sans 3', sans-serif;
        font-size: 24px;
        font-weight: 600;
        line-height: 1.25;
        letter-spacing: -0.02em;
        color: var(--color-gray-200);
    }
    .credit p {
        max-width: 56ch;
        margin-top: 12px;
        color: var(--color-gray-400);
        font-size: 15px;
        line-height: 1.7;
    }
    .credit-links {
        display: flex;
        flex-wrap: wrap;
        gap: 12px 32px;
        margin-top: 20px;
    }
    .credit-link {
        display: inline-flex;
        align-items: center;
        gap: 12px;
        color: var(--color-blue-300);
        font-size: 14px;
        line-height: 1.5;
    }
    a:hover {
        text-decoration: underline;
        text-underline-offset: 4px;
    }
    a:focus-visible {
        outline: 2px solid var(--color-blue-400);
        outline-offset: 5px;
        border-radius: 3px;
    }
    @media (max-width: 900px) {
        .introduction {
            gap: 32px;
            grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
        }
    }
    @media (max-width: 700px) {
        .about-page {
            padding-bottom: 48px;
        }
        .introduction {
            grid-template-columns: 1fr;
            gap: 24px;
            padding-bottom: 28px;
        }
        .lead {
            font-size: 24px;
        }
    }
</style>
