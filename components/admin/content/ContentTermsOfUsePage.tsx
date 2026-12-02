import React from 'react';
import ContentLegalPage from './ContentLegalPage';
import { at } from '../../../utils/adminText';

const ContentTermsOfUsePage: React.FC = () => (
    <ContentLegalPage contentKey="termsOfUse" title={at('Terms of Use')} sectionsTitle={at('Terms Sections')} />
);

export default ContentTermsOfUsePage;
