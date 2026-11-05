export interface IUserPermission {
    permissions: string[];
}

export interface IUserProfile {
    publicId: string;
    firstname?: string;
    lastname?: string;
    email?: string;
    phoneNumber?: string;
    role: string;
    activeFlag?: boolean;
    lastLogin?: string;
}
