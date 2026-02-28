import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface RamadanContextType {
    isRamadan: boolean;
    setIsRamadan: (value: boolean) => void;
}

const RamadanContext = createContext<RamadanContextType | undefined>(undefined);

export const RamadanProvider = ({ children }: { children: ReactNode }) => {
    const [isRamadan, setIsRamadan] = useState<boolean>(false);

    useEffect(() => {
        AsyncStorage.getItem('isRamadan').then((saved) => {
            if (saved !== null) setIsRamadan(saved === 'true');
        });
    }, []);

    useEffect(() => {
        AsyncStorage.setItem('isRamadan', String(isRamadan));
    }, [isRamadan]);

    return (
        <RamadanContext.Provider value={{ isRamadan, setIsRamadan }}>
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
