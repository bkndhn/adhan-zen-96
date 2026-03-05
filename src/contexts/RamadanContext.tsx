import React, { createContext, useContext, ReactNode } from 'react';
import { useAppSettings } from '../hooks/useAppSettings';

interface RamadanContextType {
    isRamadan: boolean;
}

const RamadanContext = createContext<RamadanContextType | undefined>(undefined);

export const RamadanProvider = ({ children }: { children: ReactNode }) => {
    const { isRamadan } = useAppSettings();

    return (
        <RamadanContext.Provider value={{ isRamadan }}>
            {children}
        </RamadanContext.Provider>
    );
};

export const useRamadanContext = () => {
    const context = useContext(RamadanContext);
    if (context === undefined) {
        throw new Error('useRamadanContext must be used within a RamadanProvider');
    }
    return context;
};
