export default /* GraphQL */ `
  type PlatformMetrics {
    totalProjects: Int!
    totalImages: Int!
    totalImagesReviewed: Int!
    totalImagesNotReviewed: Int!
    totalUsers: Int!
    totalCameras: Int!
    totalWirelessCameras: Int!
    "Distinct organizations (case-insensitive) among the filtered Projects"
    totalOrganizations: Int!
    "Distinct countries among the filtered Projects"
    totalCountries: Int!
  }

  type ProjectMetrics {
    projectId: String!
    projectName: String!
    organization: String
    description: String
    internalDescription: String
    pointOfContact: PointOfContact
    useCases: [ProjectUseCase!]!
    country: String
    state_province: String
    location: Location
    imageCount: Int!
    imagesReviewed: Int!
    imagesNotReviewed: Int!
    cameraCount: Int!
    wirelessCameraCount: Int!
    userCount: Int!
    imagesAddedSinceLastSnapshot: Int!
    type: ProjectType
    stage: ProjectStage
  }

  type PlatformStatsSnapshot {
    _id: ID!
    snapshotDate: Date!
    platform: PlatformMetrics!
    "Filtered totals from the preceding snapshot. Only returned by platformStats (latest)."
    previousPlatform: PlatformMetrics
    projects: [ProjectMetrics!]!
  }
`;
