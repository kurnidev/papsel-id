# Land/rental extension contract

Preserve PAPSEL.ID layout, existing data, id/en and light/dark/system. No payments/broker role. No commit/push. Preserve pending AppearanceSettings removal of country indicators.

## Listing DTO / payload (optional input with backwards-compatible defaults)
- transactionType: 'sale'|'rent' (default sale)
- priceUnit: 'total'|'m2'|'hectare' (default total). price is the quoted amount in IDR for this unit, NOT a calculated total.
- rentalPeriod: 'month'|'year'|'season'|null (required for rent; null for sale)
- minimumRentalMonths: number|null (optional positive integer; only month/year), deposit: number|null (nonnegative optional), availableFrom: ISO date|null.
- availableUntil: ISO date|null for rented end, status 'rented' available via listingAction operation 'rented'.
- expiresAt: ISO timestamp|null; availabilityConfirmedAt: ISO timestamp|null. New published listings validity 90 days; legacy listings no expiration until explicitly confirmed. listingAction operation 'confirmAvailability' refreshes confirmation+90 days; must not republish inactive/sold/rented or bypass moderation. Public queries exclude expired listings. Dashboard retains them for renewal. Return expiry reminder DTO/account notification honestly.
- land geometry/condition/legal attributes stored inside validated details, not free unbounded JSON:
  frontage, slope, fillCondition, floodHistory, vehicleAccess, irrigationType, waterSource, waterSeasonality, machineryAccess, growingSeasons, plantAge, plantedArea, productiveCondition, transportAccess, advertiserRelationship ('owner'|'authorized'), occupancyStatus, disputeDisclosure, rightsExpiry, zoning, customaryRights, boundaryNotes, accessDirections, surveyMeetingPoint.
- locationPrecision: 'exact'|'approximate' (default exact). Exact private coordinates must never be exposed when approximate selected; public coordinates rounded to 2 decimals. Owner/admin retain originals. Approximate public polygon omitted (no leak). boundary: Array<[latitude,longitude]> max100 valid finite coordinates, 0 or >=3 points, labelled illustrative/not legal survey; payload editable JSON textarea acceptable in existing form.
- meeting-point sensitive details only scoped owner/admin. Other legal disclosures public with explicit advertiser declaration, never imply legal certification.
- per-price filters: transactionType, priceUnit, rentalPeriod, irrigationType, vehicleAccess, waterSource. Never compare incomparable amounts silently. Existing numeric price filters apply quoted units selected; labels clarify.

## Shared helper
Parent owns lib/property-presentation.ts for locale-aware formatPropertyPrice(property,language), formatLandArea(area,language) using existing lib/i18n; transaction labels and price unit suffixes. Other agents import it. Helper accepts optional structural props for backwards compatibility.

## Parallel ownership
A backend listing: lib/listings.ts, lib/types.ts, migration006_land_rental.sql, lib/land-listing.ts, tests/land-rental*.test.ts. Backend.ts changes only parent integration.
B dashboard listing: ListingForm.tsx, model.ts, Dashboard.tsx, lib/locales/{id,en}/land.json, tests/land-dashboard*.test.ts. Other dashboard components parent/workflow isolated.
C public: components/public/**, app/(public)/** (new comparison route allowed), tests/land-public*.test.ts. Public dictionary additions in new lib/locales/{id,en}/land-public.json. NO shared Api/Preferences/AppearanceSettings edits.
D workflows: lib/property-workflows.ts, migration007_property_workflows.sql, components/dashboard/PropertyWorkflows.tsx, tests/property-workflows*.test.ts, lib/locales/{id,en}/workflows.json. No Backend/platform/Dashboard/Shell edits: parent wires them. Export workflowActions(app,action,p,c) and workflowData(app,c) returning {savedSearches,searchMatches,surveyRequests}. Action names saveSearch/deleteSavedSearch/requestSurvey/updateSurvey. Saved searches owner scoped, validated allowlisted filters, matching published/nonexpired inventory; in-app new-match notifications keyed deduplicated property/search, not pretend email. Surveys requester sees own, admin/moderator sees all, owner sees forwarded only; notes/contacts private. Status requested/confirmed/completed/cancelled, datetime future and bounded, explicit consent and no direct advertiser contact exposure. UI PropertyWorkflows({data,refresh,admin?}) with own fetch useResource if useful; parent mounts in requests/favorites/admin inquiries without layout redesign.
Parent owns backend dispatch, platform data integration, dictionaries import in lib/i18n.ts, shared helper, production tooling/docs, tests/browser integration.

## Verification
Tests first, real memory PGlite for backend; never CLI-open live .data/papsel. Use isolated app/db QA. No live registration or mutations just to test. Existing local server3003 may need restarting after migrations only with explicit scoped parent control; don't touch3001 other project. No source dictionary rewrites, broad refactors, fake inventory, email, or promises of legal/compliance certification. Read installed Next docs before Next code. Report exact tests and remaining limitations.
