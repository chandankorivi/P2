export type UserRole = 'farmer' | 'buyer';

export interface BuyerRequirementItem {
  cropName: string;
  requiredQtyKg: number;
  offeredPricePerKg: number;
}

export interface LocationInfo {
  state: string;
  district: string;
  city: string;
  lat?: number;
  lng?: number;
}

export interface UserProfile {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  phone: string;
  location: LocationInfo;
  preferredLanguage?: 'en' | 'hi' | 'te';
  isSample?: boolean;
  createdAt?: string;
  bio?: string;
  farmSize?: string;
  companyName?: string;
  businessCategory?: string;
  cropsCommonlyPurchased?: string[];
  companyDescription?: string;
  activeCropsCount?: number;
  activeRequirementsCount?: number;
  profileCompletion?: number;
}

export interface AreaPriorityInfo {
  rank: 1 | 2 | 3 | 4;
  subRank?: number;
  label: string;
  shortLabel: string;
}

export interface LocalSamplePrice {
  cropName: string;
  city: string;
  marketName: string;
  pricePerKg: number;
  lowEstimate: number;
  highEstimate: number;
  lastUpdated: string;
  isSampleData: boolean;
  isGeneratedEstimate?: boolean;
}

export interface QuickMatchItem {
  id: string;
  userId?: string;
  cropName: string;
  requiredQtyKg?: number;
  availableQtyKg?: number;
  offeredPricePerKg?: number;
  expectedPricePerKg?: number;
  location: LocationInfo;
  buyerName?: string;
  farmerName?: string;
  avgRating?: number;
  reviewCount?: number;
  match: MatchInfo;
  areaPriority?: AreaPriorityInfo;
}

export interface ReviewItem {
  id: string;
  requestId: string;
  reviewerId: string;
  reviewerName: string;
  reviewerRole: UserRole;
  revieweeId: string;
  cropName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface PublicUserProfile extends UserProfile {
  distanceKm?: number;
  avgRating: number;
  reviewCount: number;
  completedDealsCount: number;
  activeListings: any[];
}

export interface SuggestedMandi {
  id: string;
  marketName: string;
  rawMarketName: string;
  cropName: string;
  pricePerKg: number;
  diffFromTarget: number;
  priceFit: 'great' | 'close' | 'low' | 'info' | 'exact';
  priceFitLabel: string;
  location: LocationInfo;
  city: string;
  distanceKm: number;
  isPreferredCity: boolean;
  fitScore: number;
}

export interface CropListing {
  id: string;
  farmerId: string;
  cropName: string;
  availableQtyKg: number;
  originalQtyKg?: number;
  expectedPricePerKg: number;
  location: LocationInfo;
  preferredCities?: string[];
  preferredMandis?: string[];
  localMarketPrices?: LocalSamplePrice[];
  bestMatches?: QuickMatchItem[];
  qualityGrade?: string;
  harvestDate?: string;
  description?: string;
  status: 'active' | 'closed';
  createdAt: string;
  farmer?: {
    id: string;
    fullName: string;
    phone: string;
    location: LocationInfo;
    farmSize?: string;
    avgRating?: number;
    reviewCount?: number;
    isSample?: boolean;
  } | null;
  match?: MatchInfo;
  areaPriority?: AreaPriorityInfo;
  distanceKm?: number;
  distanceIsEstimate?: boolean;
  estimatedTransportForSample?: number;
  estimatedTransportSampleQtyKg?: number;
  isSaved?: boolean;
}

export interface BuyerRequirement {
  id: string;
  buyerId: string;
  cropName: string;
  requiredQtyKg: number;
  originalQtyKg?: number;
  offeredPricePerKg: number;
  items?: BuyerRequirementItem[];
  location: LocationInfo;
  preferredCities?: string[];
  preferredMandis?: string[];
  localMarketPrices?: LocalSamplePrice[];
  bestMatches?: QuickMatchItem[];
  qualityRequirements?: string;
  deliveryDate?: string;
  description?: string;
  status: 'active' | 'closed';
  createdAt: string;
  buyer?: {
    id: string;
    fullName: string;
    companyName: string;
    businessCategory: string;
    location: LocationInfo;
    phone: string;
    avgRating?: number;
    reviewCount?: number;
    isSample?: boolean;
  } | null;
  match?: MatchInfo;
  areaPriority?: AreaPriorityInfo;
  distanceKm?: number;
  distanceIsEstimate?: boolean;
  estimatedTransportForSample?: number;
  estimatedTransportSampleQtyKg?: number;
  isSaved?: boolean;
}

export interface MatchInfo {
  label: 'Excellent Match' | 'Good Match' | 'Partial Match' | 'No Match';
  score: number;
  reasons: string[];
  gaps: string[];
  distanceKm: number | null;
  distanceIsEstimate?: boolean;
  matchedCropId?: string | null;
  matchedCropName?: string | null;
  matchedRequirementId?: string | null;
  matchedRequirementCrop?: string | null;
}

export interface MarketPrice {
  id: string;
  cropName: string;
  marketName: string;
  location: LocationInfo;
  pricePerKg: number;
  lastUpdated: string;
  isHighestSamplePrice?: boolean;
  isSampleData?: boolean;
}

export type TransportArrangement = 'farmer_delivers' | 'buyer_pickup' | 'shared';

export interface DealBreakdown {
  quantityKg: number;
  pricePerKg: number;
  cropValue: number;
  transportCost: number;
  transportArrangement: TransportArrangement;
  farmerTransportShare: number;
  buyerTransportShare: number;
  farmerEstimatedProceeds: number;
  buyerEstimatedTotal: number;
  distanceKm?: number;
  distanceIsEstimate?: boolean;
}

export type RequestStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'counteroffer'
  | 'completed'
  | 'cancelled';

export interface RequestHistoryEntry {
  action: string;
  byRole: UserRole;
  byName: string;
  pricePerKg: number;
  quantityKg: number;
  transportArrangement: TransportArrangement;
  note?: string;
  at: string;
}

export interface DealRequest {
  id: string;
  code: string;
  initiatedBy: UserRole;
  lastActionBy: UserRole;
  farmerId: string;
  buyerId: string;
  cropListingId: string | null;
  requirementId: string | null;
  cropName: string;
  quantityKg: number;
  proposedPricePerKg: number;
  transportArrangement: TransportArrangement;
  distanceKm: number;
  estimatedTransportCost: number;
  breakdown: DealBreakdown;
  note?: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  history: RequestHistoryEntry[];
  farmer?: {
    id: string;
    fullName: string;
    phone: string;
    location: LocationInfo;
    avgRating?: number;
    reviewCount?: number;
    isSample?: boolean;
  } | null;
  buyer?: {
    id: string;
    fullName: string;
    companyName: string;
    businessCategory: string;
    phone: string;
    location: LocationInfo;
    avgRating?: number;
    reviewCount?: number;
    isSample?: boolean;
  } | null;
  cropListing?: {
    id: string;
    cropName: string;
    availableQtyKg: number;
    expectedPricePerKg: number;
    qualityGrade?: string;
    status: string;
  } | null;
  requirement?: {
    id: string;
    cropName: string;
    requiredQtyKg: number;
    offeredPricePerKg: number;
    qualityRequirements?: string;
    status: string;
  } | null;
  messageCount?: number;
  myReview?: ReviewItem | null;
}

export interface ChatMessage {
  id: string;
  requestId: string;
  senderId: string;
  senderRole: UserRole;
  senderName: string;
  text: string;
  createdAt: string;
}

export interface MessageThread {
  request: DealRequest;
  lastMessage: ChatMessage | null;
  messageCount: number;
  lastActivityAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type:
    | 'message'
    | 'request_new'
    | 'request_accepted'
    | 'request_rejected'
    | 'request_counteroffer'
    | 'request_cancelled'
    | 'request_completed'
    | 'review';
  title: string;
  message: string;
  requestId: string | null;
  link: string;
  read: boolean;
  createdAt: string;
}

export interface MandiPin {
  id: string;
  marketName: string;
  location: LocationInfo;
  lat: number;
  lng: number;
  crops: { cropName: string; pricePerKg: number; lastUpdated: string }[];
  lastUpdated: string;
  distanceKm: number;
  estimatedTransportCost: number;
  matchedCropPrice: number | null;
  matchedCropName: string | null;
  areaPriority?: AreaPriorityInfo;
  isSampleData?: boolean;
}

export interface PartnerPin {
  id: string;
  role: UserRole;
  name: string;
  location: LocationInfo;
  hasExactGps: boolean;
  lat: number;
  lng: number;
  distanceKm: number;
  estimatedTransportCost: number;
  activeItems: string[];
  areaPriority?: AreaPriorityInfo;
}
