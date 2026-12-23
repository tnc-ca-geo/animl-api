import mongoose from "mongoose";

export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: mongoose.Types.ObjectId | string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  Date: { input: any; output: any; }
  JSONObject: { input: any; output: any; }
};

export type AggregationLevel =
  | 'burst'
  | 'imageAndObject'
  | 'independentDetection';

export type AutomationAction = {
  __typename?: 'AutomationAction';
  admin1Region?: Maybe<Scalars['String']['output']>;
  alertRecipients?: Maybe<Array<Scalars['String']['output']>>;
  categoryConfig?: Maybe<Scalars['JSONObject']['output']>;
  confThreshold?: Maybe<Scalars['Float']['output']>;
  country?: Maybe<Scalars['String']['output']>;
  mlModel?: Maybe<Scalars['String']['output']>;
  type: Scalars['String']['output'];
};

export type AutomationActionInput = {
  admin1Region?: InputMaybe<Scalars['String']['input']>;
  alertRecipients?: InputMaybe<Array<Scalars['String']['input']>>;
  categoryConfig?: InputMaybe<Scalars['JSONObject']['input']>;
  confThreshold?: InputMaybe<Scalars['Float']['input']>;
  country?: InputMaybe<Scalars['String']['input']>;
  mlModel?: InputMaybe<Scalars['String']['input']>;
  type: Scalars['String']['input'];
};

export type AutomationEvent = {
  __typename?: 'AutomationEvent';
  label?: Maybe<Scalars['String']['output']>;
  type: Scalars['String']['output'];
};

export type AutomationEventInput = {
  label?: InputMaybe<Scalars['String']['input']>;
  type: Scalars['String']['input'];
};

export type AutomationRule = {
  __typename?: 'AutomationRule';
  _id: Scalars['ID']['output'];
  action: AutomationAction;
  event: AutomationEvent;
  name: Scalars['String']['output'];
};

export type AutomationRuleInput = {
  _id?: InputMaybe<Scalars['ID']['input']>;
  action: AutomationActionInput;
  event: AutomationEventInput;
  name: Scalars['String']['input'];
};

export type Batch = {
  __typename?: 'Batch';
  _id: Scalars['String']['output'];
  created?: Maybe<Scalars['Date']['output']>;
  dead?: Maybe<Scalars['Int']['output']>;
  errors?: Maybe<Array<BatchError>>;
  imageErrors?: Maybe<Scalars['Int']['output']>;
  ingestionComplete?: Maybe<Scalars['Date']['output']>;
  originalFile?: Maybe<Scalars['String']['output']>;
  overrideSerial?: Maybe<Scalars['String']['output']>;
  processingEnd?: Maybe<Scalars['Date']['output']>;
  processingStart?: Maybe<Scalars['Date']['output']>;
  projectId: Scalars['String']['output'];
  remaining?: Maybe<Scalars['Int']['output']>;
  stoppingInitiated?: Maybe<Scalars['Date']['output']>;
  total?: Maybe<Scalars['Int']['output']>;
  uploadComplete?: Maybe<Scalars['Date']['output']>;
  uploadedFile?: Maybe<Scalars['String']['output']>;
};

export type BatchError = {
  __typename?: 'BatchError';
  _id: Scalars['String']['output'];
  batch: Scalars['String']['output'];
  created: Scalars['Date']['output'];
  error: Scalars['String']['output'];
};

export type BatchPayload = {
  __typename?: 'BatchPayload';
  batch?: Maybe<Batch>;
};

export type BatchesConnection = {
  __typename?: 'BatchesConnection';
  batches: Array<Batch>;
  pageInfo?: Maybe<PageInfo>;
};

export type CameraConfig = {
  __typename?: 'CameraConfig';
  _id: Scalars['String']['output'];
  deployments: Array<Deployment>;
};

export type Category = {
  __typename?: 'Category';
  _id: Scalars['String']['output'];
  color: Scalars['String']['output'];
  name: Scalars['String']['output'];
  taxonomy?: Maybe<Scalars['String']['output']>;
};

export type ClearBatchErrorsInput = {
  batch: Scalars['String']['input'];
};

export type ClearImageErrorsInput = {
  batch: Scalars['String']['input'];
};

export type CloseUploadInput = {
  batchId: Scalars['String']['input'];
  multipartUploadId: Scalars['String']['input'];
  parts: Array<CloseUploadPart>;
};

export type CloseUploadPart = {
  ETag: Scalars['String']['input'];
  PartNumber: Scalars['Int']['input'];
};

export type CreateBatchErrorInput = {
  batch: Scalars['String']['input'];
  error: Scalars['String']['input'];
};

export type CreateDeploymentInput = {
  cameraId: Scalars['ID']['input'];
  deployment: DeploymentInput;
};

export type CreateImageCommentInput = {
  comment: Scalars['String']['input'];
  imageId: Scalars['ID']['input'];
};

export type CreateImageErrorInput = {
  batch: Scalars['String']['input'];
  error: Scalars['String']['input'];
  image: Scalars['String']['input'];
};

export type CreateImageInput = {
  md: Scalars['JSONObject']['input'];
};

export type CreateImagePayload = {
  __typename?: 'CreateImagePayload';
  imageAttempt?: Maybe<ImageAttempt>;
};

export type CreateImageTagsInput = {
  tags: Array<CreateTagInput>;
};

export type CreateInternalLabelInput = {
  bbox: Array<Scalars['Float']['input']>;
  conf?: InputMaybe<Scalars['Float']['input']>;
  labelId: Scalars['String']['input'];
  mlModel: Scalars['String']['input'];
  mlModelVersion: Scalars['String']['input'];
};

export type CreateInternalLabelsInput = {
  imageId: Scalars['ID']['input'];
  labels: Array<CreateInternalLabelInput>;
};

export type CreateLabelInput = {
  _id?: InputMaybe<Scalars['ID']['input']>;
  bbox: Array<Scalars['Float']['input']>;
  conf?: InputMaybe<Scalars['Float']['input']>;
  imageId: Scalars['ID']['input'];
  labelId: Scalars['String']['input'];
  labeledDate?: InputMaybe<Scalars['Date']['input']>;
  mlModel?: InputMaybe<Scalars['String']['input']>;
  objectId: Scalars['ID']['input'];
  userId?: InputMaybe<Scalars['ID']['input']>;
  validation?: InputMaybe<ValidationInput>;
};

export type CreateLabelsInput = {
  labels: Array<CreateLabelInput>;
};

export type CreateObjectInput = {
  imageId: Scalars['ID']['input'];
  object: ObjectInput;
};

export type CreateObjectsInput = {
  objects: Array<CreateObjectInput>;
};

export type CreateProjectInput = {
  availableMLModels: Array<Scalars['String']['input']>;
  country?: InputMaybe<Scalars['String']['input']>;
  description: Scalars['String']['input'];
  internalDescription: Scalars['String']['input'];
  location?: InputMaybe<LocationInput>;
  name: Scalars['String']['input'];
  organization?: InputMaybe<Scalars['String']['input']>;
  pointOfContact: PointOfContactInput;
  stage?: InputMaybe<ProjectStage>;
  state_province?: InputMaybe<Scalars['String']['input']>;
  timezone: Scalars['String']['input'];
  type?: InputMaybe<ProjectType>;
  useCases: Array<ProjectUseCase>;
};

export type CreateProjectLabelInput = {
  color: Scalars['String']['input'];
  ml?: InputMaybe<Scalars['Boolean']['input']>;
  name: Scalars['String']['input'];
  reviewerEnabled?: InputMaybe<Scalars['Boolean']['input']>;
};

export type CreateProjectTagInput = {
  color: Scalars['String']['input'];
  name: Scalars['String']['input'];
};

export type CreateTagInput = {
  imageId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type CreateUploadInput = {
  originalFile: Scalars['String']['input'];
  partCount?: InputMaybe<Scalars['Int']['input']>;
};

export type CreateUploadPayload = {
  __typename?: 'CreateUploadPayload';
  batch: Scalars['String']['output'];
  multipartUploadId?: Maybe<Scalars['String']['output']>;
  url?: Maybe<Scalars['String']['output']>;
  urls?: Maybe<Array<Scalars['String']['output']>>;
  user: Scalars['String']['output'];
};

export type CreateUserInput = {
  roles: Array<UserRole>;
  username: Scalars['String']['input'];
};

export type CreateViewInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  editable: Scalars['Boolean']['input'];
  filters: FiltersInput;
  name: Scalars['String']['input'];
};

export type CreateViewPayload = {
  __typename?: 'CreateViewPayload';
  view?: Maybe<View>;
};

export type CurrentUser = {
  __typename?: 'CurrentUser';
  preferences: UserPreferences;
  updated?: Maybe<Scalars['Date']['output']>;
  username: Scalars['String']['output'];
};

export type DeleteCameraInput = {
  cameraId: Scalars['ID']['input'];
};

export type DeleteDeploymentInput = {
  cameraId: Scalars['ID']['input'];
  deploymentId: Scalars['ID']['input'];
};

export type DeleteImageCommentInput = {
  id: Scalars['String']['input'];
  imageId: Scalars['ID']['input'];
};

export type DeleteImageTagsInput = {
  tags: Array<DeleteTagInput>;
};

export type DeleteImagesByFilterInput = {
  filters: FiltersInput;
};

export type DeleteImagesByFilterTaskInput = {
  filters: FiltersInput;
};

export type DeleteImagesInput = {
  imageIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type DeleteLabelInput = {
  imageId: Scalars['ID']['input'];
  labelId: Scalars['ID']['input'];
  objectId: Scalars['ID']['input'];
};

export type DeleteLabelsInput = {
  labels: Array<DeleteLabelInput>;
};

export type DeleteObjectInput = {
  imageId: Scalars['ID']['input'];
  objectId: Scalars['ID']['input'];
};

export type DeleteObjectsInput = {
  objects: Array<DeleteObjectInput>;
};

export type DeleteProjectLabelInput = {
  _id: Scalars['ID']['input'];
  processAsTask: Scalars['Boolean']['input'];
};

export type DeleteProjectLabelPayload = {
  __typename?: 'DeleteProjectLabelPayload';
  isOk?: Maybe<Scalars['Boolean']['output']>;
  movingToTask?: Maybe<Scalars['Boolean']['output']>;
  task?: Maybe<Task>;
};

export type DeleteProjectTagInput = {
  _id: Scalars['ID']['input'];
};

export type DeleteTagInput = {
  imageId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type DeleteViewInput = {
  viewId: Scalars['ID']['input'];
};

export type DeleteViewPayload = {
  __typename?: 'DeleteViewPayload';
  project?: Maybe<Project>;
};

export type Deployment = {
  __typename?: 'Deployment';
  _id: Scalars['ID']['output'];
  description?: Maybe<Scalars['String']['output']>;
  editable?: Maybe<Scalars['Boolean']['output']>;
  location?: Maybe<Location>;
  name: Scalars['String']['output'];
  startDate?: Maybe<Scalars['Date']['output']>;
  timezone: Scalars['String']['output'];
};

export type DeploymentDiffsInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  editable?: InputMaybe<Scalars['Boolean']['input']>;
  location?: InputMaybe<LocationInput>;
  name?: InputMaybe<Scalars['String']['input']>;
  startDate?: InputMaybe<Scalars['Date']['input']>;
  timezone?: InputMaybe<Scalars['String']['input']>;
};

export type DeploymentInput = {
  _id: Scalars['ID']['input'];
  description?: InputMaybe<Scalars['String']['input']>;
  editable?: InputMaybe<Scalars['Boolean']['input']>;
  location?: InputMaybe<LocationInput>;
  name: Scalars['String']['input'];
  startDate: Scalars['Date']['input'];
  timezone: Scalars['String']['input'];
};

export type DeploymentSortOrder =
  | 'alphabetical'
  | 'dateAdded';

export type ExportError = {
  __typename?: 'ExportError';
  message?: Maybe<Scalars['String']['output']>;
};

export type ExportErrorsInput = {
  filters: ImageErrorsFilterInput;
};

export type ExportInput = {
  aggregateObjects: Scalars['Boolean']['input'];
  filters: FiltersInput;
  format: Format;
  onlyIncludeReviewed: Scalars['Boolean']['input'];
  timezone: Scalars['String']['input'];
};

export type ExportPayload = {
  __typename?: 'ExportPayload';
  documentId: Scalars['ID']['output'];
};

export type ExportStatusInput = {
  documentId: Scalars['ID']['input'];
};

export type ExportStatusPayload = {
  __typename?: 'ExportStatusPayload';
  count?: Maybe<Scalars['Int']['output']>;
  error?: Maybe<Array<ExportError>>;
  meta?: Maybe<Scalars['JSONObject']['output']>;
  status: Scalars['String']['output'];
  url?: Maybe<Scalars['String']['output']>;
};

export type Filters = {
  __typename?: 'Filters';
  addedEnd?: Maybe<Scalars['Date']['output']>;
  addedStart?: Maybe<Scalars['Date']['output']>;
  cameras?: Maybe<Array<Scalars['String']['output']>>;
  createdEnd?: Maybe<Scalars['Date']['output']>;
  createdStart?: Maybe<Scalars['Date']['output']>;
  custom?: Maybe<Scalars['String']['output']>;
  deployments?: Maybe<Array<Scalars['String']['output']>>;
  labels?: Maybe<Array<Scalars['String']['output']>>;
  reviewed?: Maybe<Scalars['Boolean']['output']>;
  tags?: Maybe<Array<Scalars['String']['output']>>;
};

export type FiltersInput = {
  addedEnd?: InputMaybe<Scalars['Date']['input']>;
  addedStart?: InputMaybe<Scalars['Date']['input']>;
  cameras?: InputMaybe<Array<Scalars['String']['input']>>;
  createdEnd?: InputMaybe<Scalars['Date']['input']>;
  createdStart?: InputMaybe<Scalars['Date']['input']>;
  custom?: InputMaybe<Scalars['String']['input']>;
  deployments?: InputMaybe<Array<Scalars['String']['input']>>;
  labels?: InputMaybe<Array<Scalars['String']['input']>>;
  reviewed?: InputMaybe<Scalars['Boolean']['input']>;
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type Format =
  | 'coco'
  | 'csv';

export type IPageInfo = {
  hasNext?: Maybe<Scalars['Boolean']['output']>;
  hasPrevious?: Maybe<Scalars['Boolean']['output']>;
  next?: Maybe<Scalars['String']['output']>;
  previous?: Maybe<Scalars['String']['output']>;
};

export type Image = {
  __typename?: 'Image';
  _id: Scalars['ID']['output'];
  awaitingPrediction?: Maybe<Scalars['Boolean']['output']>;
  batchId?: Maybe<Scalars['String']['output']>;
  bucket: Scalars['String']['output'];
  cameraId: Scalars['String']['output'];
  comments?: Maybe<Array<ImageComment>>;
  dateAdded: Scalars['Date']['output'];
  dateTimeAdjusted: Scalars['Date']['output'];
  dateTimeOriginal: Scalars['Date']['output'];
  deploymentId: Scalars['ID']['output'];
  fileTypeExtension: Scalars['String']['output'];
  imageBytes?: Maybe<Scalars['Int']['output']>;
  imageHeight?: Maybe<Scalars['Int']['output']>;
  imageWidth?: Maybe<Scalars['Int']['output']>;
  location?: Maybe<Location>;
  make: Scalars['String']['output'];
  mimeType?: Maybe<Scalars['String']['output']>;
  model?: Maybe<Scalars['String']['output']>;
  objects?: Maybe<Array<Object>>;
  originalFileName?: Maybe<Scalars['String']['output']>;
  path?: Maybe<Scalars['String']['output']>;
  projectId: Scalars['String']['output'];
  queryableLabelIds?: Maybe<Array<Scalars['String']['output']>>;
  reviewed?: Maybe<Scalars['Boolean']['output']>;
  tags?: Maybe<Array<Scalars['ID']['output']>>;
  timezone: Scalars['String']['output'];
  url?: Maybe<SignedImageUrl>;
  userSetData?: Maybe<Scalars['JSONObject']['output']>;
};

export type ImageAttempt = {
  __typename?: 'ImageAttempt';
  _id: Scalars['ID']['output'];
  batch?: Maybe<Scalars['String']['output']>;
  created: Scalars['Date']['output'];
  errors: Array<ImageError>;
  metadata?: Maybe<ImageMetadata>;
  projectId: Scalars['String']['output'];
};

export type ImageComment = {
  __typename?: 'ImageComment';
  _id: Scalars['ID']['output'];
  author: Scalars['String']['output'];
  comment: Scalars['String']['output'];
  created: Scalars['Date']['output'];
};

export type ImageCommentsPayload = {
  __typename?: 'ImageCommentsPayload';
  comments?: Maybe<Array<ImageComment>>;
};

export type ImageError = {
  __typename?: 'ImageError';
  _id: Scalars['String']['output'];
  batch?: Maybe<Scalars['String']['output']>;
  created: Scalars['Date']['output'];
  error: Scalars['String']['output'];
  image?: Maybe<Scalars['String']['output']>;
  path?: Maybe<Scalars['String']['output']>;
};

export type ImageErrorsConnection = {
  __typename?: 'ImageErrorsConnection';
  errors: Array<ImageError>;
  pageInfo: PageInfoWithCount;
};

export type ImageErrorsFilterInput = {
  batch: Scalars['String']['input'];
};

export type ImageMetadata = {
  __typename?: 'ImageMetadata';
  _id: Scalars['ID']['output'];
  batchId?: Maybe<Scalars['String']['output']>;
  bucket?: Maybe<Scalars['String']['output']>;
  cameraId?: Maybe<Scalars['String']['output']>;
  dateAdded?: Maybe<Scalars['Date']['output']>;
  dateTimeOriginal?: Maybe<Scalars['Date']['output']>;
  fileTypeExtension?: Maybe<Scalars['String']['output']>;
  imageBytes?: Maybe<Scalars['Int']['output']>;
  imageHeight?: Maybe<Scalars['Int']['output']>;
  imageWidth?: Maybe<Scalars['Int']['output']>;
  make?: Maybe<Scalars['String']['output']>;
  mimeType?: Maybe<Scalars['String']['output']>;
  model?: Maybe<Scalars['String']['output']>;
  originalFileName?: Maybe<Scalars['String']['output']>;
  path?: Maybe<Scalars['String']['output']>;
  timezone?: Maybe<Scalars['String']['output']>;
};

export type ImageTagsPayload = {
  __typename?: 'ImageTagsPayload';
  tags?: Maybe<Array<Scalars['ID']['output']>>;
};

export type ImagesConnection = {
  __typename?: 'ImagesConnection';
  images: Array<Image>;
  pageInfo?: Maybe<PageInfo>;
};

export type ImagesCount = {
  __typename?: 'ImagesCount';
  count?: Maybe<Scalars['Int']['output']>;
};

export type Label = {
  __typename?: 'Label';
  _id: Scalars['ID']['output'];
  bbox: Array<Scalars['Float']['output']>;
  conf?: Maybe<Scalars['Float']['output']>;
  labelId: Scalars['String']['output'];
  labeledDate: Scalars['Date']['output'];
  mlModel?: Maybe<Scalars['String']['output']>;
  mlModelVersion?: Maybe<Scalars['String']['output']>;
  type: Scalars['String']['output'];
  userId?: Maybe<Scalars['ID']['output']>;
  validation?: Maybe<Validation>;
};

export type LabelDiffsInput = {
  locked?: InputMaybe<Scalars['Boolean']['input']>;
  validation?: InputMaybe<ValidationInput>;
};

export type LabelList = {
  __typename?: 'LabelList';
  categories?: Maybe<Array<Scalars['String']['output']>>;
};

export type LabelUpdate = {
  diffs: LabelDiffsInput;
  imageId: Scalars['ID']['input'];
  labelId: Scalars['ID']['input'];
  objectId: Scalars['ID']['input'];
};

export type Location = {
  __typename?: 'Location';
  _id: Scalars['ID']['output'];
  altitude?: Maybe<Scalars['String']['output']>;
  geometry: Point;
  name?: Maybe<Scalars['String']['output']>;
};

export type LocationInput = {
  _id: Scalars['ID']['input'];
  altitude?: InputMaybe<Scalars['String']['input']>;
  geometry: PointInput;
  name?: InputMaybe<Scalars['String']['input']>;
};

export type MlModel = {
  __typename?: 'MLModel';
  _id: Scalars['String']['output'];
  categories: Array<Category>;
  defaultConfThreshold?: Maybe<Scalars['Float']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  expectsCrops: Scalars['Boolean']['output'];
  version: Scalars['String']['output'];
};

export type Mutation = {
  __typename?: 'Mutation';
  clearBatchErrors?: Maybe<StandardPayload>;
  clearImageErrors?: Maybe<StandardPayload>;
  closeUpload?: Maybe<StandardPayload>;
  createBatchError?: Maybe<BatchError>;
  createDeployment?: Maybe<Task>;
  createImage?: Maybe<CreateImagePayload>;
  createImageComment?: Maybe<ImageCommentsPayload>;
  createImageError?: Maybe<ImageError>;
  createImageTags?: Maybe<StandardPayload>;
  createInternalLabels?: Maybe<StandardPayload>;
  createLabels?: Maybe<StandardPayload>;
  createObjects?: Maybe<StandardPayload>;
  createProject?: Maybe<ProjectPayload>;
  createProjectLabel?: Maybe<ProjectLabelPayload>;
  createProjectTag?: Maybe<ProjectTagsPayload>;
  createUpload?: Maybe<CreateUploadPayload>;
  createUser?: Maybe<StandardPayload>;
  createView?: Maybe<CreateViewPayload>;
  deleteCameraConfig?: Maybe<Task>;
  deleteDeployment?: Maybe<Task>;
  deleteImageComment?: Maybe<ImageCommentsPayload>;
  deleteImageTags?: Maybe<StandardPayload>;
  deleteImages?: Maybe<StandardErrorPayload>;
  deleteImagesByFilterTask?: Maybe<Task>;
  deleteImagesTask?: Maybe<Task>;
  deleteLabels?: Maybe<StandardPayload>;
  deleteObjects?: Maybe<StandardPayload>;
  deleteProjectLabel?: Maybe<DeleteProjectLabelPayload>;
  deleteProjectTag?: Maybe<ProjectTagsPayload>;
  deleteView?: Maybe<DeleteViewPayload>;
  redriveBatch?: Maybe<StandardPayload>;
  registerCamera?: Maybe<RegisterCameraPayload>;
  resendTempPassword?: Maybe<StandardPayload>;
  setTimestampOffset?: Maybe<StandardPayload>;
  setTimestampOffsetBatchTask?: Maybe<Task>;
  setTimestampOffsetByFilterTask?: Maybe<Task>;
  stopBatch?: Maybe<StandardPayload>;
  unregisterCamera?: Maybe<UnregisterCameraPayload>;
  updateAutomationRules?: Maybe<UpdateAutomationRulesPayload>;
  updateBatch?: Maybe<BatchPayload>;
  updateCameraSerialNumber?: Maybe<Task>;
  updateDeployment?: Maybe<Task>;
  updateImageComment?: Maybe<ImageCommentsPayload>;
  updateLabels?: Maybe<StandardPayload>;
  updateObjects?: Maybe<StandardPayload>;
  updatePredictionStatus?: Maybe<StandardPayload>;
  updateProject?: Maybe<ProjectPayload>;
  updateProjectLabel?: Maybe<ProjectLabelPayload>;
  updateProjectTag?: Maybe<ProjectTagsPayload>;
  updateUser?: Maybe<StandardPayload>;
  updateUserPreferences: UserPreferences;
  updateView?: Maybe<UpdateViewPayload>;
};


export type MutationClearBatchErrorsArgs = {
  input: ClearBatchErrorsInput;
};


export type MutationClearImageErrorsArgs = {
  input: ClearImageErrorsInput;
};


export type MutationCloseUploadArgs = {
  input: CloseUploadInput;
};


export type MutationCreateBatchErrorArgs = {
  input: CreateBatchErrorInput;
};


export type MutationCreateDeploymentArgs = {
  input: CreateDeploymentInput;
};


export type MutationCreateImageArgs = {
  input: CreateImageInput;
};


export type MutationCreateImageCommentArgs = {
  input: CreateImageCommentInput;
};


export type MutationCreateImageErrorArgs = {
  input: CreateImageErrorInput;
};


export type MutationCreateImageTagsArgs = {
  input: CreateImageTagsInput;
};


export type MutationCreateInternalLabelsArgs = {
  input: CreateInternalLabelsInput;
};


export type MutationCreateLabelsArgs = {
  input: CreateLabelsInput;
};


export type MutationCreateObjectsArgs = {
  input: CreateObjectsInput;
};


export type MutationCreateProjectArgs = {
  input: CreateProjectInput;
};


export type MutationCreateProjectLabelArgs = {
  input: CreateProjectLabelInput;
};


export type MutationCreateProjectTagArgs = {
  input: CreateProjectTagInput;
};


export type MutationCreateUploadArgs = {
  input: CreateUploadInput;
};


export type MutationCreateUserArgs = {
  input: CreateUserInput;
};


export type MutationCreateViewArgs = {
  input: CreateViewInput;
};


export type MutationDeleteCameraConfigArgs = {
  input: DeleteCameraInput;
};


export type MutationDeleteDeploymentArgs = {
  input: DeleteDeploymentInput;
};


export type MutationDeleteImageCommentArgs = {
  input: DeleteImageCommentInput;
};


export type MutationDeleteImageTagsArgs = {
  input: DeleteImageTagsInput;
};


export type MutationDeleteImagesArgs = {
  input: DeleteImagesInput;
};


export type MutationDeleteImagesByFilterTaskArgs = {
  input: DeleteImagesByFilterTaskInput;
};


export type MutationDeleteImagesTaskArgs = {
  input: DeleteImagesInput;
};


export type MutationDeleteLabelsArgs = {
  input: DeleteLabelsInput;
};


export type MutationDeleteObjectsArgs = {
  input: DeleteObjectsInput;
};


export type MutationDeleteProjectLabelArgs = {
  input: DeleteProjectLabelInput;
};


export type MutationDeleteProjectTagArgs = {
  input: DeleteProjectTagInput;
};


export type MutationDeleteViewArgs = {
  input: DeleteViewInput;
};


export type MutationRedriveBatchArgs = {
  input: RedriveBatchInput;
};


export type MutationRegisterCameraArgs = {
  input: RegisterCameraInput;
};


export type MutationResendTempPasswordArgs = {
  input: ResendTempPasswordInput;
};


export type MutationSetTimestampOffsetArgs = {
  input: SetTimestampOffsetInput;
};


export type MutationSetTimestampOffsetBatchTaskArgs = {
  input: SetTimestampOffsetBatchTaskInput;
};


export type MutationSetTimestampOffsetByFilterTaskArgs = {
  input: SetTimestampOffsetByFilterTaskInput;
};


export type MutationStopBatchArgs = {
  input: StopBatchInput;
};


export type MutationUnregisterCameraArgs = {
  input: UnregisterCameraInput;
};


export type MutationUpdateAutomationRulesArgs = {
  input: UpdateAutomationRulesInput;
};


export type MutationUpdateBatchArgs = {
  input: UpdateBatchInput;
};


export type MutationUpdateCameraSerialNumberArgs = {
  input: UpdateCameraSerialNumberInput;
};


export type MutationUpdateDeploymentArgs = {
  input: UpdateDeploymentInput;
};


export type MutationUpdateImageCommentArgs = {
  input: UpdateImageCommentInput;
};


export type MutationUpdateLabelsArgs = {
  input: UpdateLabelsInput;
};


export type MutationUpdateObjectsArgs = {
  input: UpdateObjectsInput;
};


export type MutationUpdatePredictionStatusArgs = {
  input: UpdatePredictionStatusInput;
};


export type MutationUpdateProjectArgs = {
  input: UpdateProjectInput;
};


export type MutationUpdateProjectLabelArgs = {
  input: UpdateProjectLabelInput;
};


export type MutationUpdateProjectTagArgs = {
  input: UpdateProjectTagInput;
};


export type MutationUpdateUserArgs = {
  input: UpdateUserInput;
};


export type MutationUpdateUserPreferencesArgs = {
  input: UpdateUserPreferencesInput;
};


export type MutationUpdateViewArgs = {
  input: UpdateViewInput;
};

export type Object = {
  __typename?: 'Object';
  _id: Scalars['ID']['output'];
  bbox?: Maybe<Array<Scalars['Float']['output']>>;
  labels?: Maybe<Array<Label>>;
  locked: Scalars['Boolean']['output'];
};

export type ObjectDiffsInput = {
  bbox?: InputMaybe<Array<Scalars['Float']['input']>>;
  locked?: InputMaybe<Scalars['Boolean']['input']>;
};

export type ObjectInput = {
  _id: Scalars['ID']['input'];
  bbox?: InputMaybe<Array<Scalars['Float']['input']>>;
  labels?: InputMaybe<Array<CreateLabelInput>>;
  locked: Scalars['Boolean']['input'];
};

export type ObjectUpdate = {
  diffs: ObjectDiffsInput;
  imageId: Scalars['ID']['input'];
  objectId: Scalars['ID']['input'];
};

export type PageInfo = IPageInfo & {
  __typename?: 'PageInfo';
  hasNext?: Maybe<Scalars['Boolean']['output']>;
  hasPrevious?: Maybe<Scalars['Boolean']['output']>;
  next?: Maybe<Scalars['String']['output']>;
  previous?: Maybe<Scalars['String']['output']>;
};

export type PageInfoWithCount = IPageInfo & {
  __typename?: 'PageInfoWithCount';
  count?: Maybe<Scalars['Int']['output']>;
  hasNext?: Maybe<Scalars['Boolean']['output']>;
  hasPrevious?: Maybe<Scalars['Boolean']['output']>;
  next?: Maybe<Scalars['String']['output']>;
  previous?: Maybe<Scalars['String']['output']>;
};

export type PlatformMetrics = {
  __typename?: 'PlatformMetrics';
  totalCameras: Scalars['Int']['output'];
  /** Distinct countries among the filtered Projects */
  totalCountries: Scalars['Int']['output'];
  totalImages: Scalars['Int']['output'];
  totalImagesNotReviewed: Scalars['Int']['output'];
  totalImagesReviewed: Scalars['Int']['output'];
  /** Distinct organizations (case-insensitive) among the filtered Projects */
  totalOrganizations: Scalars['Int']['output'];
  totalProjects: Scalars['Int']['output'];
  totalUsers: Scalars['Int']['output'];
  totalWirelessCameras: Scalars['Int']['output'];
};

export type PlatformStatsFilterInput = {
  /** When filtering by useCases, also include Projects that have no use cases set */
  includeUnspecifiedUseCases?: InputMaybe<Scalars['Boolean']['input']>;
  stages?: InputMaybe<Array<ProjectStage>>;
  types?: InputMaybe<Array<ProjectType>>;
  /** Projects match if any of their use cases are listed. Omit to skip use-case filtering. */
  useCases?: InputMaybe<Array<ProjectUseCase>>;
};

export type PlatformStatsHistoryInput = {
  end: Scalars['Date']['input'];
  filter?: InputMaybe<PlatformStatsFilterInput>;
  start: Scalars['Date']['input'];
};

export type PlatformStatsInput = {
  filter?: InputMaybe<PlatformStatsFilterInput>;
};

export type PlatformStatsSnapshot = {
  __typename?: 'PlatformStatsSnapshot';
  _id: Scalars['ID']['output'];
  platform: PlatformMetrics;
  /** Filtered totals from the preceding snapshot. Only returned by platformStats (latest). */
  previousPlatform?: Maybe<PlatformMetrics>;
  projects: Array<ProjectMetrics>;
  snapshotDate: Scalars['Date']['output'];
};

export type Point = {
  __typename?: 'Point';
  coordinates: Array<Scalars['Float']['output']>;
  type: Scalars['String']['output'];
};

export type PointInput = {
  coordinates: Array<Scalars['Float']['input']>;
  type: Scalars['String']['input'];
};

export type PointOfContact = {
  __typename?: 'PointOfContact';
  email?: Maybe<Scalars['String']['output']>;
  name?: Maybe<Scalars['String']['output']>;
};

export type PointOfContactInput = {
  email: Scalars['String']['input'];
  name: Scalars['String']['input'];
};

export type Project = {
  __typename?: 'Project';
  _id: Scalars['String']['output'];
  automationRules?: Maybe<Array<AutomationRule>>;
  availableMLModels?: Maybe<Array<Scalars['String']['output']>>;
  cameraConfigs?: Maybe<Array<CameraConfig>>;
  country?: Maybe<Scalars['String']['output']>;
  created: Scalars['Date']['output'];
  description?: Maybe<Scalars['String']['output']>;
  /** Admin-only summary of the Project (who, what, where). Null for non-superusers. */
  internalDescription?: Maybe<Scalars['String']['output']>;
  labels?: Maybe<Array<ProjectLabel>>;
  location?: Maybe<Location>;
  name: Scalars['String']['output'];
  organization?: Maybe<Scalars['String']['output']>;
  /** Null for non-superusers. */
  pointOfContact?: Maybe<PointOfContact>;
  stage?: Maybe<ProjectStage>;
  state_province?: Maybe<Scalars['String']['output']>;
  tags?: Maybe<Array<ProjectTag>>;
  timezone: Scalars['String']['output'];
  type?: Maybe<ProjectType>;
  useCases?: Maybe<Array<ProjectUseCase>>;
  views: Array<View>;
};

export type ProjectLabel = {
  __typename?: 'ProjectLabel';
  _id: Scalars['String']['output'];
  color: Scalars['String']['output'];
  ml: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  reviewerEnabled: Scalars['Boolean']['output'];
};

export type ProjectLabelPayload = {
  __typename?: 'ProjectLabelPayload';
  labels?: Maybe<Array<ProjectLabel>>;
};

export type ProjectMetrics = {
  __typename?: 'ProjectMetrics';
  cameraCount: Scalars['Int']['output'];
  country?: Maybe<Scalars['String']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  imageCount: Scalars['Int']['output'];
  imagesAddedSinceLastSnapshot: Scalars['Int']['output'];
  imagesNotReviewed: Scalars['Int']['output'];
  imagesReviewed: Scalars['Int']['output'];
  internalDescription?: Maybe<Scalars['String']['output']>;
  location?: Maybe<Location>;
  organization?: Maybe<Scalars['String']['output']>;
  pointOfContact?: Maybe<PointOfContact>;
  projectId: Scalars['String']['output'];
  projectName: Scalars['String']['output'];
  stage?: Maybe<ProjectStage>;
  state_province?: Maybe<Scalars['String']['output']>;
  type?: Maybe<ProjectType>;
  useCases: Array<ProjectUseCase>;
  userCount: Scalars['Int']['output'];
  wirelessCameraCount: Scalars['Int']['output'];
};

export type ProjectPayload = {
  __typename?: 'ProjectPayload';
  project?: Maybe<Project>;
};

export type ProjectRegistration = {
  __typename?: 'ProjectRegistration';
  _id: Scalars['ID']['output'];
  active: Scalars['Boolean']['output'];
  projectId: Scalars['String']['output'];
};

export type ProjectSortPreference = {
  __typename?: 'ProjectSortPreference';
  projectId: Scalars['String']['output'];
  sortOrder: DeploymentSortOrder;
};

export type ProjectStage =
  | 'demo'
  | 'production';

export type ProjectTag = {
  __typename?: 'ProjectTag';
  _id: Scalars['ID']['output'];
  color: Scalars['String']['output'];
  name: Scalars['String']['output'];
};

export type ProjectTagsPayload = {
  __typename?: 'ProjectTagsPayload';
  tags?: Maybe<Array<ProjectTag>>;
};

export type ProjectType =
  | 'external'
  | 'internal';

export type ProjectUseCase =
  | 'biosecurity'
  | 'human_wildlife_conflict_mitigation'
  | 'monitoring_conservation_interventions'
  | 'other'
  | 'research';

export type Query = {
  __typename?: 'Query';
  batches?: Maybe<BatchesConnection>;
  exportAnnotations?: Maybe<Task>;
  exportErrors?: Maybe<Task>;
  image?: Maybe<Image>;
  imageErrors?: Maybe<ImageErrorsConnection>;
  images?: Maybe<ImagesConnection>;
  imagesCount?: Maybe<ImagesCount>;
  labels?: Maybe<LabelList>;
  me: CurrentUser;
  mlModels?: Maybe<Array<MlModel>>;
  /** Distinct organization names across all Projects. Superuser only. */
  organizations: Array<Scalars['String']['output']>;
  platformStats?: Maybe<PlatformStatsSnapshot>;
  platformStatsHistory: Array<PlatformStatsSnapshot>;
  projects?: Maybe<Array<Project>>;
  stats?: Maybe<Task>;
  task?: Maybe<Task>;
  tasks?: Maybe<TasksPayload>;
  users?: Maybe<UsersPayload>;
  wirelessCameras?: Maybe<Array<WirelessCamera>>;
};


export type QueryBatchesArgs = {
  input: QueryBatchesInput;
};


export type QueryExportAnnotationsArgs = {
  input: ExportInput;
};


export type QueryExportErrorsArgs = {
  input: ExportErrorsInput;
};


export type QueryImageArgs = {
  input: QueryImageInput;
};


export type QueryImageErrorsArgs = {
  input: QueryImageErrorsInput;
};


export type QueryImagesArgs = {
  input: QueryImagesInput;
};


export type QueryImagesCountArgs = {
  input: QueryImagesCountInput;
};


export type QueryMlModelsArgs = {
  input?: InputMaybe<QueryMlModelsInput>;
};


export type QueryPlatformStatsArgs = {
  input?: InputMaybe<PlatformStatsInput>;
};


export type QueryPlatformStatsHistoryArgs = {
  input: PlatformStatsHistoryInput;
};


export type QueryProjectsArgs = {
  input?: InputMaybe<QueryProjectsInput>;
};


export type QueryStatsArgs = {
  input: QueryStatsInput;
};


export type QueryTaskArgs = {
  input: QueryTaskInput;
};


export type QueryTasksArgs = {
  input?: InputMaybe<QueryTasksInput>;
};


export type QueryUsersArgs = {
  input?: InputMaybe<QueryUsersInput>;
};


export type QueryWirelessCamerasArgs = {
  input?: InputMaybe<QueryWirelessCamerasInput>;
};

export type QueryBatchesInput = {
  filter?: InputMaybe<FilterEnum>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  next?: InputMaybe<Scalars['String']['input']>;
  paginatedField?: InputMaybe<Scalars['String']['input']>;
  previous?: InputMaybe<Scalars['String']['input']>;
  sortAscending?: InputMaybe<Scalars['Boolean']['input']>;
};

export type QueryImageErrorsInput = {
  filters: ImageErrorsFilterInput;
  limit?: InputMaybe<Scalars['Int']['input']>;
  next?: InputMaybe<Scalars['String']['input']>;
  paginatedField?: InputMaybe<Scalars['String']['input']>;
  previous?: InputMaybe<Scalars['String']['input']>;
  sortAscending?: InputMaybe<Scalars['Boolean']['input']>;
};

export type QueryImageInput = {
  imageId: Scalars['ID']['input'];
};

export type QueryImagesCountInput = {
  filters: FiltersInput;
};

export type QueryImagesInput = {
  filters: FiltersInput;
  limit?: InputMaybe<Scalars['Int']['input']>;
  next?: InputMaybe<Scalars['String']['input']>;
  paginatedField?: InputMaybe<Scalars['String']['input']>;
  previous?: InputMaybe<Scalars['String']['input']>;
  sortAscending?: InputMaybe<Scalars['Boolean']['input']>;
};

export type QueryMlModelsInput = {
  _ids?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type QueryProjectsInput = {
  _ids?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type QueryStatsInput = {
  aggregationLevel: AggregationLevel;
  filters: FiltersInput;
  independenceInterval?: InputMaybe<Scalars['Int']['input']>;
};

export type QueryTaskInput = {
  taskId: Scalars['ID']['input'];
};

export type QueryTasksInput = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  next?: InputMaybe<Scalars['String']['input']>;
  paginatedField?: InputMaybe<Scalars['String']['input']>;
  previous?: InputMaybe<Scalars['String']['input']>;
  sortAscending?: InputMaybe<Scalars['Boolean']['input']>;
};

export type QueryUsersInput = {
  filter?: InputMaybe<Scalars['String']['input']>;
};

export type QueryWirelessCamerasInput = {
  _ids?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type RedriveBatchInput = {
  batch?: InputMaybe<Scalars['String']['input']>;
};

export type RegisterCameraInput = {
  cameraId: Scalars['ID']['input'];
  make: Scalars['String']['input'];
};

export type RegisterCameraPayload = {
  __typename?: 'RegisterCameraPayload';
  project?: Maybe<Project>;
  wirelessCameras?: Maybe<Array<WirelessCamera>>;
};

export type ResendTempPasswordInput = {
  username: Scalars['String']['input'];
};

export type SetTimestampOffsetBatchTaskInput = {
  imageIds: Array<Scalars['ID']['input']>;
  offsetMs: Scalars['Float']['input'];
};

export type SetTimestampOffsetByFilterTaskInput = {
  filters: FiltersInput;
  offsetMs: Scalars['Float']['input'];
};

export type SetTimestampOffsetInput = {
  imageId: Scalars['ID']['input'];
  offsetMs: Scalars['Int']['input'];
};

export type SignedImageUrl = {
  __typename?: 'SignedImageUrl';
  medium: Scalars['String']['output'];
  original: Scalars['String']['output'];
  small: Scalars['String']['output'];
};

export type StandardErrorPayload = {
  __typename?: 'StandardErrorPayload';
  errors?: Maybe<Array<Scalars['String']['output']>>;
  isOk?: Maybe<Scalars['Boolean']['output']>;
};

export type StandardPayload = {
  __typename?: 'StandardPayload';
  isOk?: Maybe<Scalars['Boolean']['output']>;
};

export type StopBatchInput = {
  batch: Scalars['String']['input'];
};

export type Task = {
  __typename?: 'Task';
  _id: Scalars['ID']['output'];
  created: Scalars['Date']['output'];
  output?: Maybe<Scalars['JSONObject']['output']>;
  projectId: Scalars['String']['output'];
  status: Scalars['String']['output'];
  type: Scalars['String']['output'];
  updated: Scalars['Date']['output'];
  user: Scalars['String']['output'];
};

export type TasksPayload = {
  __typename?: 'TasksPayload';
  pageInfo: PageInfo;
  tasks: Array<Task>;
};

export type UnregisterCameraInput = {
  cameraId: Scalars['ID']['input'];
};

export type UnregisterCameraPayload = {
  __typename?: 'UnregisterCameraPayload';
  project?: Maybe<Project>;
  wirelessCameras?: Maybe<Array<WirelessCamera>>;
};

export type UpdateAutomationRulesInput = {
  automationRules: Array<AutomationRuleInput>;
};

export type UpdateAutomationRulesPayload = {
  __typename?: 'UpdateAutomationRulesPayload';
  automationRules?: Maybe<Array<AutomationRule>>;
};

export type UpdateBatchInput = {
  _id: Scalars['String']['input'];
  ingestionComplete?: InputMaybe<Scalars['Date']['input']>;
  originalFile?: InputMaybe<Scalars['String']['input']>;
  overrideSerial?: InputMaybe<Scalars['String']['input']>;
  processingEnd?: InputMaybe<Scalars['Date']['input']>;
  processingStart?: InputMaybe<Scalars['Date']['input']>;
  total?: InputMaybe<Scalars['Int']['input']>;
  uploadComplete?: InputMaybe<Scalars['Date']['input']>;
  uploadedFile?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateCameraSerialNumberInput = {
  cameraId: Scalars['ID']['input'];
  newId: Scalars['String']['input'];
};

export type UpdateDeploymentInput = {
  cameraId: Scalars['ID']['input'];
  deploymentId: Scalars['ID']['input'];
  diffs: DeploymentDiffsInput;
};

export type UpdateImageCommentInput = {
  comment: Scalars['String']['input'];
  id: Scalars['String']['input'];
  imageId: Scalars['ID']['input'];
};

export type UpdateLabelsInput = {
  updates: Array<LabelUpdate>;
};

export type UpdateObjectsInput = {
  updates: Array<ObjectUpdate>;
};

export type UpdatePredictionStatusInput = {
  imageId: Scalars['ID']['input'];
  status: Scalars['Boolean']['input'];
};

export type UpdateProjectInput = {
  availableMLModels?: InputMaybe<Array<Scalars['String']['input']>>;
  country?: InputMaybe<Scalars['String']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  internalDescription?: InputMaybe<Scalars['String']['input']>;
  location?: InputMaybe<LocationInput>;
  name?: InputMaybe<Scalars['String']['input']>;
  organization?: InputMaybe<Scalars['String']['input']>;
  pointOfContact?: InputMaybe<PointOfContactInput>;
  stage?: InputMaybe<ProjectStage>;
  state_province?: InputMaybe<Scalars['String']['input']>;
  timezone?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<ProjectType>;
  useCases?: InputMaybe<Array<ProjectUseCase>>;
};

export type UpdateProjectLabelInput = {
  _id: Scalars['ID']['input'];
  color: Scalars['String']['input'];
  ml?: InputMaybe<Scalars['Boolean']['input']>;
  name: Scalars['String']['input'];
  reviewerEnabled?: InputMaybe<Scalars['Boolean']['input']>;
};

export type UpdateProjectTagInput = {
  _id: Scalars['ID']['input'];
  color: Scalars['String']['input'];
  name: Scalars['String']['input'];
};

export type UpdateUserInput = {
  roles: Array<UserRole>;
  username: Scalars['String']['input'];
};

export type UpdateUserPreferencesInput = {
  name: Scalars['String']['input'];
  value: Scalars['JSONObject']['input'];
};

export type UpdateViewInput = {
  diffs: ViewDiffsInput;
  viewId: Scalars['ID']['input'];
};

export type UpdateViewPayload = {
  __typename?: 'UpdateViewPayload';
  view?: Maybe<View>;
};

export type User = {
  __typename?: 'User';
  created?: Maybe<Scalars['Date']['output']>;
  email?: Maybe<Scalars['String']['output']>;
  enabled?: Maybe<Scalars['Boolean']['output']>;
  roles: Array<UserRole>;
  status?: Maybe<Scalars['String']['output']>;
  updated?: Maybe<Scalars['Date']['output']>;
  username: Scalars['String']['output'];
};

export type UserPreferences = {
  __typename?: 'UserPreferences';
  deploymentsSortOrder: Array<ProjectSortPreference>;
};

export type UserRole =
  | 'manager'
  | 'member'
  | 'observer';

export type UsersPayload = {
  __typename?: 'UsersPayload';
  users: Array<User>;
};

export type Validation = {
  __typename?: 'Validation';
  userId?: Maybe<Scalars['ID']['output']>;
  validated: Scalars['Boolean']['output'];
  validationDate: Scalars['Date']['output'];
};

export type ValidationInput = {
  userId: Scalars['ID']['input'];
  validated: Scalars['Boolean']['input'];
  validationDate?: InputMaybe<Scalars['Date']['input']>;
};

export type View = {
  __typename?: 'View';
  _id: Scalars['ID']['output'];
  description?: Maybe<Scalars['String']['output']>;
  editable?: Maybe<Scalars['Boolean']['output']>;
  filters: Filters;
  name: Scalars['String']['output'];
};

export type ViewDiffsInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  filters?: InputMaybe<FiltersInput>;
  name?: InputMaybe<Scalars['String']['input']>;
};

export type WirelessCamera = {
  __typename?: 'WirelessCamera';
  _id: Scalars['String']['output'];
  make: Scalars['String']['output'];
  model?: Maybe<Scalars['String']['output']>;
  projRegistrations: Array<ProjectRegistration>;
};

export type FilterEnum =
  | 'COMPLETED'
  | 'CURRENT';
