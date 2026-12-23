export default /* GraphQL */ `
  input PlatformStatsFilterInput {
    types: [ProjectType!]
    stages: [ProjectStage!]
    "Projects match if any of their use cases are listed. Omit to skip use-case filtering."
    useCases: [ProjectUseCase!]
    "When filtering by useCases, also include Projects that have no use cases set"
    includeUnspecifiedUseCases: Boolean
  }
`;
