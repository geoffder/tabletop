import {
    CollectionReference,
    FieldValue,
    Firestore,
    QueryDocumentSnapshot,
    Timestamp,
    type Transaction
} from '@google-cloud/firestore'
import { BaseError, SiteInvite } from '@tabletop/common'
import { Value } from 'typebox/value'
import { concealedCause, secretReference } from '../../security/secretReference.js'
import type { SiteInviteStore } from '../stores/siteInviteStore.js'
import { AlreadyExistsError, NotFoundError, UnknownStorageError } from '../stores/errors.js'
import { isFirestoreError } from './errors.js'

const ALREADY_EXISTS = 6
const NOT_FOUND = 5

export class FirestoreSiteInviteStore implements SiteInviteStore {
    private readonly invites: CollectionReference<SiteInvite>

    constructor(firestore: Firestore) {
        this.invites = firestore.collection('siteInvites').withConverter(siteInviteConverter)
    }

    async find(code: string, transaction?: Transaction): Promise<SiteInvite | undefined> {
        const doc = this.invites.doc(code)
        try {
            const snapshot = transaction ? await transaction.get(doc) : await doc.get()
            return snapshot.data()
        } catch (error) {
            this.handleError(error, code)
        }
    }

    async findNewest(limit: number): Promise<SiteInvite[]> {
        try {
            const snapshot = await this.invites.orderBy('createdAt', 'desc').limit(limit).get()
            return snapshot.docs.map((doc) => doc.data())
        } catch (error) {
            this.handleError(error)
        }
    }

    async create(invite: SiteInvite): Promise<void> {
        try {
            await this.invites.doc(invite.code).create(invite)
        } catch (error) {
            this.handleError(error, invite.code)
        }
    }

    recordMember(code: string, userId: string, transaction: Transaction): void {
        transaction.update(this.invites.doc(code), {
            joinedUserIds: FieldValue.arrayUnion(userId)
        })
    }

    async recordCancellation(code: string, cancelledAt: Date): Promise<void> {
        try {
            await this.invites.doc(code).update({ cancelledAt })
        } catch (error) {
            this.handleError(error, code)
        }
    }

    private handleError(error: unknown, code?: string): never {
        if (error instanceof BaseError) throw error
        const type = 'SiteInvite'
        const id = code === undefined ? 'newest' : secretReference(code)
        const cause = concealedCause(error, code === undefined ? [] : [code])
        if (isFirestoreError(error) && error.code === ALREADY_EXISTS) {
            throw new AlreadyExistsError({ type, id, field: 'id', cause })
        }
        if (isFirestoreError(error) && error.code === NOT_FOUND) {
            throw new NotFoundError({ type, id })
        }
        throw new UnknownStorageError({ type, id, cause })
    }
}

const siteInviteConverter = {
    toFirestore: (invite: SiteInvite) => invite,
    fromFirestore(snapshot: QueryDocumentSnapshot): SiteInvite {
        const invite = Object.fromEntries(
            Object.entries(snapshot.data()).map(([field, value]) => [
                field,
                value instanceof Timestamp ? value.toDate() : value
            ])
        )
        Value.Assert(SiteInvite, invite)
        return invite
    }
}
