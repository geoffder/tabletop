import { BaseError } from '@tabletop/common'

export class SiteInviteRequiredError extends BaseError {
    readonly statusCode = 400

    constructor() {
        super({
            name: 'SiteInviteRequiredError',
            message: 'You need an invite link to join this site.'
        })
    }
}

export class SiteInviteNotOpenError extends BaseError {
    readonly statusCode = 400

    constructor() {
        super({
            name: 'SiteInviteNotOpenError',
            message: 'This invite link no longer works. Ask for a new one.'
        })
    }
}
