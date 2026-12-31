import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { compile } from '@inlang/paraglide-js'
import { siteNameFs } from './siteNameFs.js'

const project = path.resolve('project.inlang')
const { default: config } = await import(
    pathToFileURL(path.join(project, 'paraglide.config.ts')).href
)

await compile({ ...config, project, fs: siteNameFs })
