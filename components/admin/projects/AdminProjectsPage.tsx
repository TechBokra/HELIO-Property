import React, { useState } from 'react';
import { at } from '../../../utils/adminText';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAllProjects, deleteProject as apiDeleteProject } from '../../../services/projects';
import { getAllPartnersForAdmin } from '../../../services/partners';
import { getAllProperties } from '../../../services/properties';
import { useAdminTable } from '../../hooks/useAdminTable';
import { useLanguage } from '../../shared/LanguageContext';
import { Project, AdminPartner } from '../../../types';
import ConfirmationModal from '../../shared/ConfirmationModal';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../ui/Table';
import Pagination from '../../shared/Pagination';
import { Input } from '../../ui/Input';
import { Button } from '../../ui/Button';
import { ResponsiveList } from '../../shared/ResponsiveList';
import { Card, CardContent } from '../../ui/Card';
import { BuildingIcon } from '../../ui/Icons';
import ErrorState from '../../shared/ErrorState';
import { useCityStore } from '../../../store/useCityStore';
import { useAuth } from '../../auth/AuthContext';
import { filterRecordsByCityScope } from '../../../utils/cityScope';
import { invalidateAllProjectQueries, invalidateAllPropertyQueries } from '../../../utils/queryInvalidation';
import { getEffectivePropertySource, propertyQueryKeys } from '../../../utils/propertyQueryKeys';

const AdminProjectsPage: React.FC = () => {
    const { language, t } = useLanguage();
    const t_admin = t.adminDashboard;
    const queryClient = useQueryClient();
    const { currentUser } = useAuth();
    const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
    const adminCityScope = useCityStore((s) => s.adminCityScope);
    const cities = useCityStore((s) => s.cities);

    const getCityBadgeName = (cityId?: string) => {
        const target = cities.find(c => c.id === (cityId || 'heliopolis'));
        return target ? target.name[language] : (language === 'ar' ? 'هليوبوليس الجديدة' : 'New Heliopolis');
    };

    const propertySource = getEffectivePropertySource();
    const { data: rawProjects, isLoading: loadingProjects, isError: isErrorProjects, refetch: refetchProjects } = useQuery({ queryKey: ['allProjects'], queryFn: getAllProjects });
    const { data: partners, isLoading: loadingPartners, isError: isErrorPartners, refetch: refetchPartners } = useQuery({ queryKey: ['allPartnersAdmin'], queryFn: getAllPartnersForAdmin });
    const { data: properties, isLoading: loadingProperties, isError: isErrorProperties, refetch: refetchProperties } = useQuery({
        queryKey: propertyQueryKeys.operationalAll(currentUser, propertySource),
        queryFn: () => getAllProperties(),
    });

    const projects = React.useMemo(() => {
        if (!rawProjects) return [];
        return filterRecordsByCityScope(rawProjects, adminCityScope, currentUser);
    }, [rawProjects, adminCityScope, currentUser]);

    const isLoading = loadingProjects || loadingPartners || loadingProperties;
    const isError = isErrorProjects || isErrorPartners || isErrorProperties;

    const refetchAll = () => {
        refetchProjects();
        refetchPartners();
        refetchProperties();
    }

    const projectsWithDetails = React.useMemo(() => {
        if (isLoading) return [];
        return (projects || []).map(project => {
            const partner = (partners || []).find(p => p.id === project.partnerId);
            const unitsCount = (properties || []).filter(p => p.projectId === project.id).length;
            return { ...project, partnerName: (language === 'ar' ? (partner as any)?.nameAr : partner?.name) || partner?.name || '—', unitsCount };
        });
    }, [projects, partners, properties, isLoading, language]);

    const deleteMutation = useMutation({
        mutationFn: async (projectId: string) => {
            await apiDeleteProject(projectId);
        },
        onSuccess: (_ok, projectId) => {
            invalidateAllProjectQueries(queryClient, projectId);
            invalidateAllPropertyQueries(queryClient, { projectId });
            setProjectToDelete(null);
        }
    });
    
    const { paginatedItems, totalPages, currentPage, setCurrentPage, searchTerm, setSearchTerm } = useAdminTable({
        data: projectsWithDetails,
        itemsPerPage: 10,
        initialSort: { key: 'name.en', direction: 'ascending' },
        searchFn: (item: typeof projectsWithDetails[0], term) => 
            (item.name?.en?.toLowerCase().includes(term) || false) || 
            (item.name?.ar?.includes(term) || false) || 
            (item.partnerName?.toLowerCase().includes(term) || false),
        filterFns: {},
    });

    const renderTable = (items: typeof projectsWithDetails) => (
        <div className="bg-white dark:bg-gray-900 rounded-lg shadow border border-gray-200 dark:border-gray-700 overflow-hidden">
             <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>{t_admin.projects.table.project}</TableHead>
                        <TableHead>{language === 'ar' ? 'المدينة / النطاق الفرعي' : 'City Portal'}</TableHead>
                        <TableHead>{t_admin.projects.table.partner}</TableHead>
                        <TableHead>{t_admin.projects.table.units}</TableHead>
                        <TableHead>{t_admin.projects.table.actions}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                        {isLoading ? (
                        <TableRow><TableCell colSpan={5} className="text-center p-8">{at('Loading...')}</TableCell></TableRow>
                    ) : items.map(p => (
                        <TableRow key={p.id}>
                            <TableCell>
                                <div className="flex items-center gap-3">
                                    <img loading="lazy" decoding="async" src={p.imageUrl} alt={p.name[language]} className="w-16 h-12 object-cover rounded-md"/>
                                    <div className="font-medium text-gray-900 dark:text-white">{p.name[language]}</div>
                                </div>
                            </TableCell>
                            <TableCell>
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                    {getCityBadgeName(p.cityId)}
                                </span>
                            </TableCell>
                            <TableCell>{p.partnerName}</TableCell>
                            <TableCell className="tabular-nums font-semibold">{p.unitsCount}</TableCell>
                            <TableCell>
                                <Link to={`/admin/projects/edit/${p.id}`}><Button variant="link">{t.adminShared.edit}</Button></Link>
                                <Button variant="link" className="text-red-500" onClick={() => setProjectToDelete(p)}>{t.adminShared.delete}</Button>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );

    const renderCard = (p: typeof projectsWithDetails[0]) => (
        <Card key={p.id} className="overflow-hidden">
            <div className="relative h-32 bg-gray-200">
                 <img loading="lazy" decoding="async" src={p.imageUrl} alt={p.name[language]} className="w-full h-full object-cover" />
            </div>
            <CardContent className="p-4">
                <h3 className="font-bold text-gray-900 dark:text-white mb-1">{p.name[language]}</h3>
                <p className="text-xs text-gray-500 mb-3">{p.partnerName}</p>
                
                <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 mb-4">
                    <BuildingIcon className="w-4 h-4" />
                    <span>{p.unitsCount} Units</span>
                </div>

                <div className="flex justify-end gap-2 border-t border-gray-200 dark:border-gray-700 pt-3">
                     <Link to={`/admin/projects/edit/${p.id}`}><Button variant="ghost" size="sm">{t.adminShared.edit}</Button></Link>
                     <Button variant="ghost" size="sm" className="text-red-500 hover:bg-red-50" onClick={() => setProjectToDelete(p)}>{t.adminShared.delete}</Button>
                </div>
            </CardContent>
        </Card>
    );

    if (isError) {
        return <ErrorState onRetry={refetchAll} />;
    }

    return (
        <div>
            {projectToDelete && (
                <ConfirmationModal
                    isOpen={!!projectToDelete}
                    onClose={() => setProjectToDelete(null)}
                    onConfirm={() => deleteMutation.mutate(projectToDelete.id)}
                    title={at('Delete Project')}
                    message={t_admin.projects.confirmDelete}
                />
            )}
            <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">{t_admin.projects.title}</h1>
                    <p className="text-gray-500 dark:text-gray-400">{t_admin.projects.subtitle}</p>
                </div>
                <Link to="/admin/projects/new">
                    <Button>{t.projectDashboard?.addProject || (language === 'ar' ? 'إضافة مشروع' : 'Add Project')}</Button>
                </Link>
            </div>

            <div className="mb-4">
                 <Input placeholder={t_admin.filter.search} value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="max-w-sm"/>
            </div>

            <ResponsiveList 
                items={paginatedItems}
                renderTable={renderTable}
                renderCard={renderCard}
                emptyState={<div className="text-center py-8 text-gray-500">{at('No projects found.')}</div>}
            />

            <div className="mt-4">
                <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
            </div>
        </div>
    );
};

export default AdminProjectsPage;