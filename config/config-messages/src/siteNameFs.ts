import nodeFs from 'node:fs'
import { SITE_NAME } from '@tabletop/common'

const UPSTREAM_SITE_NAME = /Board ?Together/g

// The message files keep upstream's name, so that merging upstream never conflicts over it.
export function withSiteName(messages: string): string {
    return messages.replace(UPSTREAM_SITE_NAME, SITE_NAME)
}

const readFile = new Proxy(nodeFs.promises.readFile, {
    async apply(target, thisArg, args) {
        const contents: string | Buffer = await Reflect.apply(target, thisArg, args)
        if (!String(args[0]).endsWith('.json')) return contents
        return typeof contents === 'string'
            ? withSiteName(contents)
            : Buffer.from(withSiteName(contents.toString('utf8')))
    }
})

export const siteNameFs: typeof nodeFs = {
    ...nodeFs,
    promises: { ...nodeFs.promises, readFile }
}
