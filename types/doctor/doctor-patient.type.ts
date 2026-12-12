// /doctors/auth/workspace/connections 응답 DTO
export interface DoctorPatientDTO {
  pregnancy_id: number;
  mother_name: string;
  mother_birth_date?: string | null;
  mother_phone: string;
  baby_names: string[];
  weeks: number | null;
  days: number | null;
  due_date: string | null;
  due_date_at_40_weeks?: string | null;
  predicted_delivery_date?: string | null;
  status: "active" | "ended";
  ended_on: string | null;
  pregnancy_status: string;
}

export interface DoctorCareRequestDTO {
  id: number;
  pregnancy_id: number;
  mother_name: string;
  requested_at: string;
}

export interface DoctorConnectionsDTO {
  patients: DoctorPatientDTO[];
  requests: DoctorCareRequestDTO[];
}
