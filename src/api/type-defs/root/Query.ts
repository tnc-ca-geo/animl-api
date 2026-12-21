export default /* GraphQL */ `
  type Query {
    me: CurrentUser!
    users(input: QueryUsersInput): UsersPayload
    tasks(input: QueryTasksInput): TasksPayload
    task(input: QueryTaskInput!): Task
    projects(input: QueryProjectsInput): [Project!]
    "Distinct organization names across all Projects. Superuser only."
    organizations: [String!]!
    image(input: QueryImageInput!): Image
    images(input: QueryImagesInput!): ImagesConnection
    imagesCount(input: QueryImagesCountInput!): ImagesCount
    imageErrors(input: QueryImageErrorsInput!): ImageErrorsConnection
    labels: LabelList
    wirelessCameras(input: QueryWirelessCamerasInput): [WirelessCamera!]
    mlModels(input: QueryMLModelsInput): [MLModel!]
    batches(input: QueryBatchesInput!): BatchesConnection
    exportAnnotations(input: ExportInput!): Task
    exportErrors(input: ExportErrorsInput!): Task
    stats(input: QueryStatsInput!): Task
    platformStats(input: PlatformStatsInput): PlatformStatsSnapshot
    platformStatsHistory(input: PlatformStatsHistoryInput!): [PlatformStatsSnapshot!]!
  }
`;
