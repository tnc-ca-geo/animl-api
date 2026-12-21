export default /* GraphQL */ `
  type Deployment {
    _id: ID!
    name: String!
    description: String
    location: Location
    timezone: String!
    startDate: Date
    editable: Boolean
  }

  type CameraConfig {
    _id: String!
    deployments: [Deployment!]!
  }

  type ProjectLabel {
    _id: String!
    name: String!
    color: String!
    reviewerEnabled: Boolean!
    ml: Boolean!
  }

  type ProjectTag {
    _id: ID!
    name: String!
    color: String!
  }

  enum ProjectType {
    internal
    external
  }

  enum ProjectStage {
    demo
    production
  }

  enum ProjectUseCase {
    biosecurity
    research
    monitoring_conservation_interventions
    human_wildlife_conflict_mitigation
    other
  }

  type PointOfContact {
    name: String
    email: String
  }

  type Project {
    _id: String!
    name: String!
    timezone: String!
    description: String
    "Admin-only summary of the Project (who, what, where). Null for non-superusers."
    internalDescription: String
    "Null for non-superusers."
    pointOfContact: PointOfContact
    useCases: [ProjectUseCase!]
    views: [View!]!
    automationRules: [AutomationRule!]
    cameraConfigs: [CameraConfig!]
    labels: [ProjectLabel!]
    tags: [ProjectTag!]
    availableMLModels: [String!]
    type: ProjectType
    stage: ProjectStage
    organization: String
    location: Location
    country: String
    state_province: String
    created: Date!
  }
`;
