import React from 'react';
import { Download } from 'lucide-react';
import * as XLSX from 'xlsx';

interface Customer {
    id: string;
    name: string;
    product?: string;
    amt?: number | string;
    referredBy?: string;
    fi?: string;
    status?: string;
    stage?: string;
}

interface ExportExcelButtonProps {
    customers: Customer[];
    fileName?: string;
}

export const ExportExcelButton: React.FC<ExportExcelButtonProps> = ({
    customers,
    fileName = 'Finotero_Analytics_Export.xlsx',
}) => {
    const handleExport = () => {
        // 1. Format the raw customer state data into clean worksheet rows
        const exportData = customers.map((c, index) => ({
            'S.No': index + 1,
            'Customer ID': c.id || 'N/A',
            'Customer Name': c.name || 'Unspecified',
            Product: c.product || 'Unspecified',
            'Sanctioned Amount (₹ Cr)': parseFloat(c.amt as string) || 0,
            'Referral Partner': c.referredBy || 'Direct / Internal',
            'Lender / FI': c.fi || 'Unassigned',
            Status: c.status || c.stage || 'Active',
        }));

        // 2. Create worksheet & workbook
        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Analytics Data');

        // 3. Auto-fit column widths
        const maxCols = [
            { wch: 6 },  // S.No
            { wch: 15 }, // Customer ID
            { wch: 25 }, // Name
            { wch: 18 }, // Product
            { wch: 22 }, // Amount
            { wch: 22 }, // Referral
            { wch: 20 }, // FI
            { wch: 12 }, // Status
        ];
        worksheet['!cols'] = maxCols;

        // 4. Download file
        XLSX.writeFile(workbook, fileName);
    };

    return (
        <button
            onClick={handleExport}
            className="flex items-center space-x-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg shadow-xs hover:bg-slate-50 transition-colors"
            title="Export data to Microsoft Excel"
        >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export Excel</span>
        </button>
    );
};

export default ExportExcelButton;