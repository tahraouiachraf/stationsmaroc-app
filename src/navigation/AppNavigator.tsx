import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';

import LoginScreen from '../screens/auth/LoginScreen';
import HomeScreen from '../screens/home/HomeScreen';
import SettingScreen from '../screens/setting/SettingScreen';

import BalanceScreen from '../screens/balance/BalanceScreen';

import SupplierScreen from '../screens/supplier/SupplierScreen';
import SupplierFormScreen from '../screens/supplier/SupplierFormScreen';

import CustomerScreen from '../screens/customer/CustomerScreen';
import CustomerFormScreen from '../screens/customer/CustomerFormScreen';

import ProductScreen from '../screens/product/ProductScreen';
import ProductFormScreen from '../screens/product/ProductFormScreen';

import UserScreen from '../screens/user/UserScreen';
import UserFormScreen from '../screens/user/UserFormScreen';

import PurchaseScreen from '../screens/purchase/PurchaseScreen';
import PurchaseFormScreen from '../screens/purchase/PurchaseFormScreen';

import SaleScreen from '../screens/sale/SaleScreen';
import SaleFormScreen from '../screens/sale/SaleFormScreen';

import TransferScreen from '../screens/transfer/TransferScreen';
import TransferFormScreen from '../screens/transfer/TransferFormScreen';

import ChargeScreen from '../screens/charge/ChargeScreen';
import ChargeFormScreen from '../screens/charge/ChargeFormScreen';

import PaymentScreen from '../screens/payment/PaymentScreen';
import PaymentFormScreen from '../screens/payment/PaymentFormScreen';

import TransactionScreen from '../screens/transaction/TransactionScreen';
import TransactionFormScreen from '../screens/transaction/TransactionFormScreen';

import CategoryScreen from '../screens/category/CategoryScreen';
import CategoryFormScreen from '../screens/category/CategoryFormScreen';
import SubCategoryScreen from '../screens/subCategory/SubCategoryScreen';
import SubCategoryFormScreen from '../screens/subCategory/SubCategoryFormScreen';

import StockScreen from '../screens/stock/StockScreen';
import BorneScreen from '../screens/borne/BorneScreen';
import BorneFormScreen from '../screens/borne/BorneFormScreen';

import SessionsScreen from '../screens/session/SessionsScreen';
import PartnersScreen from '../screens/partner/PartnersScreen';
import PartnersFormScreen from '../screens/partner/PartnersFormScreen';

import InventoryScreen from '../screens/inventory/InventoryScreen';
import StatisticsScreen from '../screens/statistic/StatisticsScreen';
import RoleScreen from '../screens/role/RoleScreen';
import RoleFormScreen from '../screens/role/RoleFormScreen';
import PermissionScreen from '../screens/permission/PermissionScreen';
import PermissionFormScreen from '../screens/permission/PermissionFormScreen';

export type RootStackParamList = {
    Login: undefined;
    Home: { user?: any };
    Settings: undefined;
    Balance: undefined;
    Supplier: undefined;
    SupplierForm: { supplier: any | null };
    Customer: undefined;
    CustomerForm: { customer: any | null };
    Product: undefined;
    ProductForm: { product: any | null };
    User: undefined;
    UserForm: { user: any | null };
    Purchase: undefined;
    PurchaseForm: { purchase: any | null };
    Sale: undefined;
    SaleForm: { sale: any | null };
    Transfer: undefined;
    TransferForm: { transfer: any | null };
    Charge: undefined;
    ChargeForm: { charge: any | null };
    Payment: undefined;
    PaymentForm: { payment: any | null };
    Transaction: undefined;
    TransactionForm: { transaction: any | null };
    Category: undefined;
    CategoryForm: { category: any | null };
    SubCategory: { categoryId?: number; categoryName?: string };
    SubCategoryForm: { subCategory: any | null; categoryId?: number };
    Stock: undefined;
    Borne: undefined;
    BorneForm: { borne: any | null };
    Sessions: undefined;
    Partners: undefined;
    PartnersForm: { partner: any | null };
    Inventory: undefined;
    Statistics: undefined;
    Role: undefined;
    RoleForm: { mode: string; id?: string; roleData?: any };
    Permission: undefined;
    PermissionForm: { mode: string; id?: string; permissionData?: any };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const AppNavigator = () => {
    const { isAuthenticated } = useAuth();

    return (
        <Stack.Navigator
            key={isAuthenticated ? 'authenticated' : 'guest'}
            initialRouteName={isAuthenticated ? 'Home' : 'Login'}
            screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
        >
            {isAuthenticated ? (
                <>
                    <Stack.Screen name="Home" component={HomeScreen} />
                    <Stack.Screen name="Settings" component={SettingScreen} options={{ animation: 'slide_from_bottom' }} />
                    <Stack.Screen name="Balance" component={BalanceScreen} />
                    <Stack.Screen name="Supplier" component={SupplierScreen} />
                    <Stack.Screen name="SupplierForm" component={SupplierFormScreen} />
                    <Stack.Screen name="Customer" component={CustomerScreen} />
                    <Stack.Screen name="CustomerForm" component={CustomerFormScreen} />
                    <Stack.Screen name="Product" component={ProductScreen} />
                    <Stack.Screen name="ProductForm" component={ProductFormScreen} />
                    <Stack.Screen name="User" component={UserScreen} />
                    <Stack.Screen name="UserForm" component={UserFormScreen} />
                    <Stack.Screen name="Purchase" component={PurchaseScreen} />
                    <Stack.Screen name="PurchaseForm" component={PurchaseFormScreen} />
                    <Stack.Screen name="Sale" component={SaleScreen} />
                    <Stack.Screen name="SaleForm" component={SaleFormScreen} />
                    <Stack.Screen name="Transfer" component={TransferScreen} />
                    <Stack.Screen name="TransferForm" component={TransferFormScreen} />
                    <Stack.Screen name="Charge" component={ChargeScreen} />
                    <Stack.Screen name="ChargeForm" component={ChargeFormScreen} />
                    <Stack.Screen name="Payment" component={PaymentScreen} />
                    <Stack.Screen name="PaymentForm" component={PaymentFormScreen} />
                    <Stack.Screen name="Transaction" component={TransactionScreen} />
                    <Stack.Screen name="TransactionForm" component={TransactionFormScreen} />
                    <Stack.Screen name="Category" component={CategoryScreen} />
                    <Stack.Screen name="CategoryForm" component={CategoryFormScreen} />
                    <Stack.Screen name="SubCategory" component={SubCategoryScreen} />
                    <Stack.Screen name="SubCategoryForm" component={SubCategoryFormScreen} />
                    <Stack.Screen name="Stock" component={StockScreen} />
                    <Stack.Screen name="Borne" component={BorneScreen} />
                    <Stack.Screen name="BorneForm" component={BorneFormScreen} />
                    <Stack.Screen name="Sessions" component={SessionsScreen} />
                    <Stack.Screen name="Partners" component={PartnersScreen} />
                    <Stack.Screen name="PartnersForm" component={PartnersFormScreen} />
                    <Stack.Screen name="Inventory" component={InventoryScreen} />
                    <Stack.Screen name="Statistics" component={StatisticsScreen} />
                    <Stack.Screen name="Role" component={RoleScreen} />
                    <Stack.Screen name="RoleForm" component={RoleFormScreen} />
                    <Stack.Screen name="Permission" component={PermissionScreen} />
                    <Stack.Screen name="PermissionForm" component={PermissionFormScreen} />
                </>
            ) : (
                <Stack.Screen name="Login" component={LoginScreen} />
            )}
        </Stack.Navigator>
    );
};

export default AppNavigator;
