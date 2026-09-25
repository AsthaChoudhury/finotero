export interface NavItem {
    id: string;
    label: string;
    path: string;
    iconName: string;
    badge?: string | number;
    adminOnly?: boolean;
}