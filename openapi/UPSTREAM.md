The API client is generated from `booking-api.yaml`, pinned to backend commit [`5d7771797b4d4031b2d5ad0c878f2222cb404c22`](https://github.com/gabriel-rost/booking/commit/5d7771797b4d4031b2d5ad0c878f2222cb404c22). The snapshot's Git blob SHA (`e432f52b1d35a197b1b7fef591fd6aab06a0f066`) was verified against that backend commit.

To update the snapshot, use `npm run api:sync -- --ref <40-character-backend-commit-sha>`. The script rejects mutable branch names so installs and CI builds can use a stable contract. Public backend repositories can be read anonymously; for a private backend repository, set `GITHUB_TOKEN` to a token with read access to the repository before running the command.

The initial snapshot was generated from the backend changes published in the pinned commit.
