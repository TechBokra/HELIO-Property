import React from 'react';
import ContentLegalPage from './ContentLegalPage';
import { at } from '../../../utils/adminText';

const ContentPrivacyPolicyPage: React.FC = () => (
    <ContentLegalPage contentKey="privacyPolicy" title={at('Privacy Policy')} sectionsTitle={at('Policy Sections')} />
);

export default ContentPrivacyPolicyPage;
