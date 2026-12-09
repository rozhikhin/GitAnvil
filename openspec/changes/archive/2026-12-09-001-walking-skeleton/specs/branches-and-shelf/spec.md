# Delta Spec: Branches & Shelf

## ADDED Requirements

### Requirement: Categorized Branches & Tags Tree

The Branches pane SHALL display `HEAD`, `Local` branches, `Remote` branches, and `Tags` in a searchable tree with ahead/behind indicators.

#### Scenario: Filter branches by name

- **GIVEN** a repository with local branches, remote tracking branches, and tags
- **WHEN** the user types `dag` into the Branches filter input
- **THEN** only matching branches and tags remain visible in their respective tree sections
