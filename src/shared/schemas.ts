import { z } from 'zod';

export const LoginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(4, 'Password must be at least 4 characters.'),
});

export const RegisterOnboardingSchema = z.object({
  name: z.string().min(2, 'Full name is required.'),
  email: z.string().email('Please enter a valid email address.'),
  phone: z.string().min(9, 'Please enter a valid Kenyan phone number (e.g. 0712 345 678).'),
  county: z.string().min(2, 'Please select your primary county.'),
  roles: z
    .array(z.enum(['buyer', 'supplier', 'professional', 'service_partner']))
    .min(1, 'Select at least one way you intend to use Jijenge.'),
  consentAccepted: z.literal(true, {
    message: 'Please confirm data privacy and contact consent to continue.',
  }),
  businessName: z.string().optional(),
  businessCategory: z.string().optional(),
  trade: z.string().optional(),
  yearsExperience: z.number().int().min(0).max(60).optional(),
  skillsSummary: z.string().optional(),
});

export const CreateQuoteRequestSchema = z.object({
  productId: z.string().optional(),
  itemNeeded: z.string().min(3, 'Describe the product or service needed.'),
  categoryName: z.string().min(2, 'Select a category.'),
  quantity: z.number().positive('Quantity must be greater than zero.'),
  unit: z.string().min(1, 'Specify a unit of measurement.'),
  county: z.string().min(2, 'Select the delivery county.'),
  town: z.string().min(2, 'Enter the town or site area.'),
  requiredDeliveryDate: z.string().min(4, 'Choose a target delivery date.'),
  deliveryRequired: z.boolean(),
  specifications: z.string().min(5, 'Include helpful grade, size, or delivery access details.'),
  attachmentName: z.string().optional(),
  contactPreference: z.enum(['Platform Inbox', 'Phone Call', 'WhatsApp Handoff']),
  consentToShareWithMatched: z.literal(true, {
    message: 'Explicit consent is required before sharing your enquiry with matched providers.',
  }),
  selectedBusinessIds: z.array(z.string()).optional(),
});

export const SubmitQuotationSchema = z.object({
  quoteRequestId: z.string().min(1, 'Quote request reference is required.'),
  productOrService: z.string().min(3, 'Specify the quoted material or service.'),
  unitPriceKes: z.number().positive('Unit price must be greater than KES 0.'),
  quantity: z.number().positive('Quantity must be greater than 0.'),
  deliveryCostKes: z.number().min(0, 'Delivery cost cannot be negative.'),
  estimatedDeliveryDate: z.string().min(4, 'Estimated delivery date is required.'),
  validUntil: z.string().min(4, 'Quote validity date is required.'),
  termsAndConditions: z.string().min(5, 'Specify payment and offloading terms.'),
  notes: z.string().optional().default(''),
});

export const CreateProductSchema = z.object({
  name: z.string().min(3, 'Product name must be at least 3 characters.'),
  categoryId: z.string().min(1, 'Category is required.'),
  description: z.string().min(10, 'Provide a clear product description.'),
  indicativePriceKes: z.number().positive().nullable(),
  unit: z.enum(['Bags', 'Tonnes', 'Pieces', 'Metres', 'Square metres', 'Litres', 'Rolls']),
  availableQuantity: z.number().int().min(0),
  minOrderQuantity: z.number().int().min(1),
  county: z.string().min(2),
  town: z.string().min(2),
  deliveryAvailable: z.boolean(),
  deliveryLeadDays: z.string().min(2),
});

export const CreateProjectSchema = z.object({
  name: z.string().min(3, 'Project name is required.'),
  projectType: z.enum([
    'Residential house',
    'Apartment development',
    'Commercial building',
    'Renovation',
    'Roofing project',
    'Interior finishing',
  ]),
  county: z.string().min(2, 'Select a county.'),
  town: z.string().min(2, 'Enter the project town/area.'),
  description: z.string().min(8, 'Add a brief project summary.'),
  estimatedBudgetKes: z.number().positive('Estimated budget must be greater than zero.'),
  expectedStartDate: z.string().min(4, 'Expected start date is required.'),
  currentStage: z.enum([
    'Planning',
    'Design',
    'Foundation',
    'Structural work',
    'Roofing',
    'Electrical and plumbing',
    'Finishing',
    'Completion',
  ]),
});

export const CreateServiceEnquirySchema = z.object({
  targetType: z.enum(['professional', 'equipment', 'business']),
  targetId: z.string().min(1),
  county: z.string().min(2, 'Select your site county.'),
  preferredDate: z.string().min(4, 'Select preferred date.'),
  scopeDescription: z.string().min(8, 'Describe your project scope or hire duration.'),
  contactPreference: z.enum(['Platform Inbox', 'Phone Call', 'WhatsApp Handoff']),
  consentGiven: z.literal(true, {
    message: 'Please confirm contact sharing consent.',
  }),
});

export const CreateJobSchema = z.object({
  title: z.string().min(3, 'Job title is required.'),
  category: z.string().min(2, 'Category is required.'),
  county: z.string().min(2, 'Location county is required.'),
  employmentType: z.enum(['Contract', 'Casual / Daily', 'Full-time', 'Subcontract']),
  workersNeeded: z.number().int().min(1).max(500),
  contractDuration: z.string().min(2, 'Contract duration is required.'),
  compensationLabel: z.string().min(2, 'Specify compensation or Negotiable.'),
  requiredSkills: z.array(z.string()).min(1, 'List at least one skill.'),
  deadline: z.string().min(4),
  description: z.string().min(10, 'Provide clear role responsibilities.'),
});

export const JobApplicationSchema = z.object({
  experienceSummary: z.string().min(10, 'Summarise your relevant site experience.'),
  phone: z.string().min(9, 'Enter your contact phone number.'),
});

export const PaymentSimulationSchema = z.object({
  idempotencyKey: z.string().min(8, 'Idempotency key is required.'),
  purpose: z.string().min(3),
  amountKes: z.number().positive(),
  method: z.enum(['M-Pesa (Simulated Daraja)', 'Bank Transfer (Demo)', 'Card (Demo)']),
  phoneOrAccount: z.string().min(4, 'Enter M-Pesa phone number or account reference.'),
});

export const UpdateProjectStageSchema = z.object({
  currentStage: z.enum([
    'Planning',
    'Design',
    'Foundation',
    'Structural work',
    'Roofing',
    'Electrical and plumbing',
    'Finishing',
    'Completion',
  ]),
});

export const AdminProductStatusSchema = z.object({
  availability: z.enum(['In Stock', 'Low Stock', 'Made to Order', 'Paused']),
});

export const AdminBusinessVerificationSchema = z.object({
  level: z.enum([
    'demo_profile',
    'phone_verified',
    'identity_reviewed',
    'business_reviewed',
    'credential_checked',
    'reference_checked',
  ]),
  note: z.string().max(300).optional(),
});

export const SendMessageSchema = z.object({
  body: z.string().min(1, 'Message cannot be empty.').max(2000),
  relatedRefLabel: z.string().optional(),
  attachmentName: z.string().optional(),
});

export const ReportListingSchema = z.object({
  targetType: z.enum(['business', 'listing', 'professional']),
  targetId: z.string().min(1),
  targetName: z.string().min(1),
  reason: z.string().min(8, 'Please describe the issue or inaccurate information.'),
});

export const RecordProjectMilestonePaymentSchema = z.object({
  stageName: z.string().min(2, 'Stage name is required.'),
  milestoneLabel: z.string().min(3, 'Enter a milestone description (e.g. Slab pour labour deposit).'),
  amountKes: z.number().positive('Milestone amount must be greater than KES 0.'),
  method: z.enum(['M-Pesa (Simulated Daraja)', 'Bank Transfer (Demo)', 'Card (Demo)']),
  phoneOrAccount: z.string().min(4, 'Enter M-Pesa phone or account reference.'),
});

