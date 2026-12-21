export default /* GraphQL */ `
  input UpdateProjectInput {
    name: String
    description: String
    internalDescription: String
    pointOfContact: PointOfContactInput
    useCases: [ProjectUseCase!]
    timezone: String
    availableMLModels: [String!]
    type: ProjectType
    stage: ProjectStage
    organization: String
    location: LocationInput
    country: String
    state_province: String
  }
`;
